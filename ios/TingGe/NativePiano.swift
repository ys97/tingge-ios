import AVFoundation
import WebKit

/// 原生钢琴音频引擎。
/// 发声完全走宿主 App 的 AVAudioEngine，不依赖 WKWebView 的 WebAudio 媒体通道，
/// 从而绕开 TrollStore / WKWebView 进程里 WebAudio 无声的问题。
/// 采样使用包内 samples/*.mp3（Salamander Grand Piano，CC BY 3.0，Alexander Holm）。
final class NativePiano: NSObject, WKScriptMessageHandler {
    static let shared = NativePiano()

    private struct Voice {
        let player = AVAudioPlayerNode()
        let pitch = AVAudioUnitTimePitch()
    }

    private let engine = AVAudioEngine()
    private var voices: [Voice] = []
    private var nextVoice = 0
    private var bufferCache: [Int: AVAudioPCMBuffer] = [:]
    private var samplesAvailable = 0
    private var sessionActive = false
    private var lastError = ""
    private var volume: Float = 0.95
    private weak var webView: WKWebView?
    private let lock = NSLock()

    override init() {
        super.init()
        setupEngine()
        preloadSamples()
    }

    func attachWebView(_ wv: WKWebView) {
        webView = wv
    }

    private func setupEngine() {
        for _ in 0..<16 {
            let v = Voice()
            v.pitch.overlap = 4
            engine.attach(v.player)
            engine.attach(v.pitch)
            engine.connect(v.player, to: v.pitch, format: nil)
            engine.connect(v.pitch, to: engine.mainMixerNode, format: nil)
            voices.append(v)
        }
        engine.mainMixerNode.outputVolume = volume
    }

    private func preloadSamples() {
        guard let dir = Bundle.main.resourceURL?.appendingPathComponent("samples"),
              let files = try? FileManager.default.contentsOfDirectory(atPath: dir.path) else {
            return
        }
        let pitchClass: [String: Int] = [
            "C": 0, "Cs": 1, "D": 2, "Ds": 3, "E": 4, "F": 5,
            "Fs": 6, "G": 7, "Gs": 8, "A": 9, "As": 10, "B": 11
        ]
        for name in files where name.lowercased().hasSuffix(".mp3") {
            let base = (name as NSString).deletingPathExtension
            guard let oct = Int(base.suffix(1)),
                  let pc = pitchClass[String(base.dropLast())] else { continue }
            let midi = (oct + 1) * 12 + pc
            do {
                let url = dir.appendingPathComponent(name)
                let file = try AVAudioFile(forReading: url)
                let buf = AVAudioPCMBuffer(
                    pcmFormat: file.processingFormat,
                    frameCapacity: AVAudioFrameCount(file.length)
                )
                guard let buffer = buf else { continue }
                try file.read(into: buffer)
                bufferCache[midi] = buffer
            } catch {
                lastError = "sample \(name): \(error.localizedDescription)"
            }
        }
        samplesAvailable = bufferCache.count
    }

    private func activate() {
        let s = AVAudioSession.sharedInstance()
        do {
            try s.setCategory(.playback, mode: .default, options: [])
            try s.setActive(true)
            sessionActive = true
        } catch {
            sessionActive = false
            lastError = "session: \(error.localizedDescription)"
        }
        if !engine.isRunning {
            do {
                try engine.prepare()
                try engine.start()
            } catch {
                lastError = "engine: \(error.localizedDescription)"
            }
        }
    }

    func play(midi: Int, dur: Double, vel: Double, delay: Double) {
        // 必须在用户手势同步调用栈里激活会话并启动引擎
        activate()
        guard engine.isRunning else {
            reportStatus()
            return
        }

        let m = max(21, min(108, midi))
        let duration = max(0.08, min(4.0, dur))
        let velocity = max(0.05, min(1.0, vel))

        // 找最近的真实钢琴采样，用 TimePitch 做半音内微调（音质损失很小）
        var bestMidi = -1
        var bestDist = Int.max
        for k in bufferCache.keys {
            let d = abs(k - m)
            if d < bestDist { bestDist = d; bestMidi = k }
        }

        lock.lock()
        let idx = nextVoice
        nextVoice = (nextVoice + 1) % voices.count
        lock.unlock()
        let v = voices[idx]
        v.player.stop()

        let buffer: AVAudioPCMBuffer
        if bestMidi >= 0, let sampled = bufferCache[bestMidi] {
            buffer = sampled
            v.pitch.pitch = Float(m - bestMidi) * 100.0
        } else {
            // 极端情况下采样缺失，用加性谐波合成兜底，保证一定有声
            buffer = synthBuffer(midi: m, dur: duration)
            v.pitch.pitch = 0
        }

        var tb = mach_timebase_info(numer: 0, denom: 0)
        mach_timebase_info(&tb)
        let ticksPerSecond = 1_000_000_000.0 * Double(tb.denom) / Double(tb.numer)
        let base = engine.outputNode.lastRenderTime?.hostTime ?? mach_absolute_time()
        let lead = 0.02 + max(0, delay)
        let when = AVAudioTime(hostTime: base + UInt64(lead * ticksPerSecond))

        v.player.volume = Float(velocity) * volume
        v.player.scheduleBuffer(buffer, at: when, options: [], completionHandler: nil)
        v.player.play(at: when)
    }

    /// 采样全部失效时的兜底钢琴音色（基频 + 3 个递减谐波 + 快速起音包络）
    private func synthBuffer(midi: Int, dur: Double) -> AVAudioPCMBuffer {
        let sr = engine.outputNode.outputFormat(forBus: 0).sampleRate
        let length = Int(sr * (dur + 0.45))
        let format = AVAudioFormat(standardFormatWithSampleRate: sr, channels: 1)!
        let buf = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(length))!
        buf.frameLength = AVAudioFrameCount(length)
        let data = buf.floatChannelData![0]
        let freq = 440.0 * pow(2.0, Double(midi - 69) / 12.0)
        for i in 0..<length {
            let t = Double(i) / sr
            let attack = min(1.0, t / 0.005)
            let decay = exp(-t * (2.6 / max(0.3, dur)))
            let s = sin(2.0 * Double.pi * freq * t)
                + 0.42 * sin(2.0 * Double.pi * freq * 2.0 * t) * exp(-t * 3.0)
                + 0.18 * sin(2.0 * Double.pi * freq * 3.0 * t) * exp(-t * 5.0)
                + 0.08 * sin(2.0 * Double.pi * freq * 4.0 * t) * exp(-t * 7.0)
            data[i] = Float(s * attack * decay * 0.34)
        }
        return buf
    }

    func stopAll() {
        for v in voices {
            v.player.stop()
        }
    }

    func setVolume(_ v: Double) {
        volume = max(0.0, min(1.0, Float(v)))
        engine.mainMixerNode.outputVolume = volume
    }

    /// 首页「试听声音」自检：依次播放 C4 - E4 - G4 并回报音频引擎状态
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
            "engine": engine.isRunning ? "running" : "stopped",
            "category": s.category.rawValue,
            "active": sessionActive,
            "samples": samplesAvailable,
            "voices": voices.count,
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
