import SwiftUI
import WebKit
import AVFoundation
import Network

@main
struct TingGeApp: App {
    @Environment(\.scenePhase) private var scenePhase

    init() {
        // 默认音频类别（ambient/soloAmbient）会被静音开关掐掉；.playback 则无视静音键
        AudioSession.configure()
    }

    var body: some Scene {
        WindowGroup {
            WebScreen()
                .statusBar(hidden: true)
                .preferredColorScheme(.dark)
        }
        .onChange(of: scenePhase) { phase in
            if phase == .active {
                AudioSession.configure()
                NativePiano.shared.refreshSession()
            }
        }
    }
}

enum AudioSession {
    private static var observerInstalled = false

    static func configure() {
        let s = AVAudioSession.sharedInstance()
        do {
            try s.setCategory(.playback, mode: .default, options: [])
            try s.setActive(true)
            NativePiano.shared.refreshSession()
        } catch {
            // 启动早期可能失败，等 scenePhase.active / 首次用户手势时再试
        }
        guard !observerInstalled else { return }
        observerInstalled = true
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            let sess = AVAudioSession.sharedInstance()
            try? sess.setCategory(.playback, mode: .default, options: [])
            try? sess.setActive(true)
            NativePiano.shared.refreshSession()
        }
        NotificationCenter.default.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { _ in
            let sess = AVAudioSession.sharedInstance()
            try? sess.setCategory(.playback, mode: .default, options: [])
            try? sess.setActive(true)
            NativePiano.shared.refreshSession()
        }
    }
}

// MARK: - 本地 HTTP 服务
// 把包内网页用 http://127.0.0.1:46123/ 提供。原因：
// ① WKWebView 的 file:// 是 opaque origin，WebAudio 常被挂起不出声、localStorage 不稳；
// ② 固定端口 → localStorage 的 origin 稳定，进度能持久化；
// ③ 普通 http 页面下 fetch / 音频解码与浏览器一致。
final class LocalWebServer {
    static let shared = LocalWebServer()
    private let fixedPort: UInt16 = 46123
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "tingge.webserver")
    private let root: URL

    private init() { root = Bundle.main.bundleURL }

    func start() -> UInt16 {
        if listener != nil { return fixedPort }
        if boot(port: fixedPort) { return fixedPort }
        if boot(port: nil) { return UInt16(listener?.port?.rawValue ?? 0) }
        return 0
    }

    private func boot(port: UInt16?) -> Bool {
        do {
            let params = NWParameters.tcp
            let endpointPort: NWEndpoint.Port = (port != nil ? NWEndpoint.Port(rawValue: port!)! : .any)
            let l = try NWListener(using: params, on: endpointPort)
            l.newConnectionHandler = { [weak self] conn in
                guard let self = self else { conn.cancel(); return }
                conn.start(queue: self.queue)
                self.receive(conn, buffer: Data())
            }
            let sem = DispatchSemaphore(value: 0)
            l.stateUpdateHandler = { state in
                switch state {
                case .ready: sem.signal()
                case .failed, .cancelled: sem.signal()
                default: break
                }
            }
            l.start(queue: queue)
            _ = sem.wait(timeout: .now() + 2.5)
            if l.port != nil {
                listener = l
                return true
            }
            l.cancel()
            return false
        } catch {
            return false
        }
    }

    private func receive(_ conn: NWConnection, buffer: Data) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 64 * 1024) { [weak self] data, _, isComplete, error in
            guard let self = self else { conn.cancel(); return }
            var buf = buffer
            if let data = data { buf.append(data) }
            if let r = buf.range(of: Data([13, 10, 13, 10])) {
                let head = String(decoding: buf.prefix(upTo: r.lowerBound), as: UTF8.self)
                self.respond(conn, head: head)
            } else if isComplete || error != nil || buf.count > 512 * 1024 {
                conn.cancel()
            } else {
                self.receive(conn, buffer: buf)
            }
        }
    }

    private func respond(_ conn: NWConnection, head: String) {
        let lines = head.components(separatedBy: "\r\n")
        let parts = (lines.first ?? "").split(separator: " ")
        let method = parts.count > 0 ? String(parts[0]) : "GET"
        var target = parts.count > 1 ? String(parts[1]) : "/"
        if let qi = target.firstIndex(of: "?") { target = String(target[..<qi]) }
        if let hi = target.firstIndex(of: "#") { target = String(target[..<hi]) }
        target = target.removingPercentEncoding ?? target
        while target.hasPrefix("/") { target.removeFirst() }
        if target.isEmpty { target = "index.html" }
        let comps = target.split(separator: "/").map(String.init)

        var status = "200 OK"
        var mime = "application/octet-stream"
        var body = Data()
        var isDir: ObjCBool = false
        if !comps.contains("..") {
            let fileURL = comps.reduce(root) { $0.appendingPathComponent($1) }
            if FileManager.default.fileExists(atPath: fileURL.path, isDirectory: &isDir), !isDir.boolValue,
               let d = try? Data(contentsOf: fileURL) {
                body = d
                switch fileURL.pathExtension.lowercased() {
                case "html", "htm": mime = "text/html; charset=utf-8"
                case "js": mime = "text/javascript; charset=utf-8"
                case "css": mime = "text/css; charset=utf-8"
                case "json": mime = "application/json; charset=utf-8"
                case "png": mime = "image/png"
                case "jpg", "jpeg": mime = "image/jpeg"
                case "svg": mime = "image/svg+xml"
                case "mp3": mime = "audio/mpeg"
                case "ogg": mime = "audio/ogg"
                case "wav": mime = "audio/wav"
                default: break
                }
            }
        }
        if body.isEmpty {
            status = "404 Not Found"
            body = Data("not found".utf8)
            mime = "text/plain; charset=utf-8"
        }

        var header = "HTTP/1.1 \(status)\r\n"
        header += "Content-Type: \(mime)\r\n"
        header += "Content-Length: \(body.count)\r\n"
        header += "Cache-Control: no-store\r\n"
        header += "Access-Control-Allow-Origin: *\r\n"
        header += "Connection: close\r\n\r\n"
        var out = Data(header.utf8)
        if method != "HEAD" { out.append(body) }
        conn.send(content: out, completion: .contentProcessed { _ in conn.cancel() })
    }
}

// MARK: - WKWebView
struct WebScreen: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        try? AVAudioSession.sharedInstance().setActive(true)

        // 宿主会话再声明一次（App.init 阶段可能过早）
        AudioSession.configure()

        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.userContentController.add(NativePiano.shared, name: "tgAudio")
        cfg.userContentController.addUserScript(
            WKUserScript(source: "window.__TG_IOS__ = true; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )

        let wv = WKWebView(frame: .zero, configuration: cfg)
        NativePiano.shared.attachWebView(wv)
        wv.isOpaque = false
        wv.backgroundColor = UIColor(red: 0x13 / 255.0, green: 0x13 / 255.0, blue: 0x15 / 255.0, alpha: 1)
        wv.scrollView.bounces = false
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.scrollView.showsVerticalScrollIndicator = false
        wv.allowsBackForwardNavigationGestures = false
        wv.uiDelegate = context.coordinator
        wv.navigationDelegate = context.coordinator
        if #available(iOS 16.4, *) { wv.isInspectable = true }

        let port = LocalWebServer.shared.start()
        if port > 0, let url = URL(string: "http://127.0.0.1:\(port)/index.html") {
            wv.load(URLRequest(url: url))
        } else if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
            wv.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return wv
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate {
        func webView(_ webView: WKWebView,
                     decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if let url = navigationAction.request.url,
               let scheme = url.scheme?.lowercased(),
               scheme == "http" || scheme == "https" || scheme == "mailto" || scheme == "tel" {
                // 只放行本机服务；外部链接交给系统
                if let host = url.host, (host == "127.0.0.1" || host == "localhost") {
                    decisionHandler(.allow)
                } else {
                    UIApplication.shared.open(url)
                    decisionHandler(.cancel)
                }
                return
            }
            decisionHandler(.allow)
        }

        // WebContent 进程被系统回收（如音频断言失败/内存不足）时自动重载，避免白屏无响应
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }

        // 页面里的 alert 不弹系统框，避免误触阻塞
        func webView(_ webView: WKWebView,
                     runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo,
                     completionHandler: @escaping () -> Void) {
            completionHandler()
        }
    }
}
