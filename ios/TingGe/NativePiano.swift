import AVFoundation
import WebKit

/// 原生钢琴音频引擎（v1.3.1 简化稳定版）。
/// 用 AVAudioPlayer 直接播放包内 samples/*.mp3（Salamander Grand Piano，CC BY 3.0），
/// 不构建 AVAudioEngine 节点图、不预解码常驻内存，避免启动阻塞与节点图异常闪退。
/// 发声完全在宿主 App 进程，绕开 WKWebView 的 WebAudio 通道。
final class NativePiano: NSObject, WKScriptMessageHandler {
    static let shared = NativePiano()

    private var sampleURLs: [Int: URL] = [:]
    private var activePlayers: [AVAudioPlayer] = []
    private var pendingItems: [DispatchWorkItem] = []
    private var sessionReady = false
    private var lastError = ""
    private var masterVolume: Float = 0.95
    private weak var webView: WKWebView?

    override init() {
        super.init()
        discoverSamples()
    }

    func attachWebView(_ wv: WKWebView) {
        webView = wv
    }

    /// 只登记文件路径，不做解码（解码交给 AVAudioPlayer 按需流式进行）
    private func discoverSamples() {
        guard let dir = Bundle.main.resourceURL?.appendingPathComponent("samples"),
              let files = try? FileManager.default.contentsOfDirectory(atPath: dir.path) else { return }
        let pitchClass: [String: Int] = [
            "C": 0, "Cs": 1, "D": 2, "Ds": 3, "E": 4, "F": 5,
            "Fs": 6, "G": 7, "Gs": 8, "A": 9, "As": 10, "B": 11
        ]
        for name in files where name.lowercased().hasSuffix(".mp3") {
            let base = (name as NSString).deletingPathExtension
            guard let oct = Int(base.suffix(1)),
                  let pc = pitchClass[String(base.dropLast())] else { continue }
            let midi = (oct + 1) * 12 + pc
            sampleURLs[midi] = dir.appendingPathComponent(name)
        }
    }

    /// 在首页、前台恢复、每次发声时反复尝试激活，直到成功
    func refreshSession() {
        let s = AVAudioSession.sharedInstance()
        do {
            try s.setCategory(.playback, mode: .default, options: [])
            try s.setActive(true)
            sessionReady = true
            lastError = ""
        } catch {
            sessionReady = false
            lastError = "\(error.localizedDescription)（代码 \(error._code)）"
        }
    }

    private func ensureSession() {
        if !sessionReady { refreshSession() }
    }

    func play(midi: Int, dur: Double, vel: Double, delay: Double) {
        ensureSession()
        let m = max(21, min(108, midi))
        let velocity = max(0.05, min(1.0, Float(vel)))
        let wait = max(0, delay)

        let work = DispatchWorkItem { [weak self] in
            guard let self = self else { return }
            self.startPlayer(midi: m, dur: dur, velocity: velocity)
        }
        pendingItems.append(work)
        if wait > 0.01 {
            DispatchQueue.main.asyncAfter(deadline: .now() + wait, execute: work)
        } else {
            work.perform()
        }
    }

    private func startPlayer(midi: Int, dur: Double, velocity: Float) {
        // 找最近的真实钢琴采样（间隔最多 2 个半音）
        var bestMidi = -1
        var bestDist = Int.max
        for k in sampleURLs.keys {
            let d = abs(k - midi)
            if d < bestDist { bestDist = d; bestMidi = k }
        }
        guard bestMidi >= 0, let url = sampleURLs[bestMidi] else {
            reportStatus()
            return
        }

        do {
            let player = try AVAudioPlayer(contentsOf: url)
            player.enableRate = true
            // 变调同时轻微改变时长，最近采样最多偏 2 半音，听感自然
            player.rate = Float(pow(2.0, Double(midi - bestMidi) / 12.0))
            player.volume = velocity * masterVolume
            player.numberOfLoops = 0
            player.prepareToPlay()
            activePlayers.append(player)
            player.play()
            // 播完或出错后及时释放，避免实例堆积
            DispatchQueue.main.asyncAfter(deadline: .now() + max(1.0, dur) + 1.2) { [weak self] in
                guard let self = self else { return }
                player.stop()
                self.activePlayers.removeAll { $0 === player }
            }
        } catch {
            reportStatus()
        }
    }

    func stopAll() {
        for item in pendingItems { item.cancel() }
        pendingItems.removeAll()
        for p in activePlayers { p.stop() }
        activePlayers.removeAll()
    }

    func setVolume(_ v: Double) {
        masterVolume = max(0.0, min(1.0, Float(v)))
        for p in activePlayers { p.volume = masterVolume }
    }

    /// 首页「试听声音」自检：依次播放 C4 - E4 - G4 并回报状态
    func testTone() {
        play(midi: 60, dur: 0.55, vel: 0.9, delay: 0)
        play(midi: 64, dur: 0.55, vel: 0.9, delay: 0.32)
        play(midi: 67, dur: 0.9, vel: 0.95, delay: 0.64)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.6) { [weak self] in
            self?.reportStatus()
        }
    }

    func reportStatus() {
        let s = AVAudioSession.sharedInstance()
        let info: [String: Any] = [
            "engine": sessionReady ? "running" : "stopped",
            "category": s.category.rawValue,
            "active": sessionReady,
            "samples": sampleURLs.count,
            "voices": 16,
            "deviceVolume": s.outputVolume,
            "error": lastError
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: info),
              let json = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__tgAudioStatus && window.__tgAudioStatus(\(json))", completionHandler: nil)
        }
    }

    // MARK: - WKScriptMessageHandler

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.name == "tgAudio",
              let body = message.body as? [String: Any] else { return }
        let cmd = body["cmd"] as? String ?? "note"
        switch cmd {
        case "note":
            let midi = (body["midi"] as? NSNumber)?.intValue ?? 60
            let dur = (body["dur"] as? NSNumber)?.doubleValue ?? 0.8
            let vel = (body["vel"] as? NSNumber)?.doubleValue ?? 0.85
            let delay = (body["delay"] as? NSNumber)?.doubleValue ?? 0
            play(midi: midi, dur: dur, vel: vel, delay: delay)
        case "freq":
            let freq = (body["freq"] as? NSNumber)?.doubleValue ?? 261.63
            let dur = (body["dur"] as? NSNumber)?.doubleValue ?? 1.2
            let vel = (body["vel"] as? NSNumber)?.doubleValue ?? 0.9
            let midi = 69.0 + 12.0 * log2(max(20.0, freq) / 440.0)
            play(midi: Int(round(midi)), dur: dur, vel: vel, delay: 0)
        case "stop":
            stopAll()
        case "test":
            testTone()
        case "volume":
            setVolume((body["v"] as? NSNumber)?.doubleValue ?? 0.95)
        case "status":
            reportStatus()
        default:
            break
        }
    }
}
