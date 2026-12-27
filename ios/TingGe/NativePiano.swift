import AVFoundation
import WebKit

/// 原生钢琴音频引擎（v1.5.0）。
/// 使用 GitHub 公有领域音源 sfzinstruments/SplendidGrandPiano（AKAI Steinway 音乐会三角钢琴，
/// MF 力度层）精选的 37 个 48kHz/192kbps M4A 采样，覆盖 MIDI 48..96 共 49 个半音。
/// 37 个半音为精确原音播放（零变速），仅 12 个半音需 ±1 半音微调，彻底消除大幅变速带来的杂音。
/// 发声完全在宿主 App 进程，绕开 WKWebView 的 WebAudio 通道。
final class NativePiano: NSObject, WKScriptMessageHandler {
    static let shared = NativePiano()

    private struct Sample {
        let url: URL
        let shift: Int
    }

    private var sampleMap: [Int: Sample] = [:]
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

    /// 读取打包内的 mapping.json，只登记路径不做解码（解码交给 AVAudioPlayer 按需流式进行）
    private func discoverSamples() {
        guard let dir = Bundle.main.resourceURL?.appendingPathComponent("piano_samples") else { return }
        guard let data = try? Data(contentsOf: dir.appendingPathComponent("mapping.json")),
              let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        for (key, value) in obj {
            guard let midi = Int(key),
                  let item = value as? [String: Any],
                  let file = item["file"] as? String else { continue }
            let shift = (item["shift"] as? NSNumber)?.intValue ?? 0
            sampleMap[midi] = Sample(url: dir.appendingPathComponent(file), shift: shift)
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
        let keys = sampleMap.keys.sorted()
        let lo = keys.first ?? 21
        let hi = keys.last ?? 108
        let m = max(lo, min(hi, midi))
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
        // 精确查表；只在采样音高与目标音差 1 半音时才做极轻微变速
        var sample = sampleMap[midi]
        var shift = 0
        if sample == nil {
            var bestMidi = -1
            var bestDist = Int.max
            for k in sampleMap.keys {
                let d = abs(k - midi)
                if d < bestDist { bestDist = d; bestMidi = k }
            }
            if bestMidi >= 0 {
                sample = sampleMap[bestMidi]
                shift = midi - bestMidi
            }
        } else {
            shift = sample!.shift
        }
        guard let chosen = sample else {
            reportStatus()
            return
        }

        do {
            let player = try AVAudioPlayer(contentsOf: chosen.url)
            if shift != 0 {
                player.enableRate = true
                player.rate = Float(pow(2.0, Double(shift) / 12.0))
            }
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
            "samples": sampleMap.count,
            "notes": sampleMap.count,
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
