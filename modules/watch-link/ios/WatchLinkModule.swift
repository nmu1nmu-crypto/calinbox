import ExpoModulesCore
import WatchConnectivity

public class WatchLinkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchLink")
    Events("onTap")

    OnCreate {
      PhoneLink.shared.changed = { [weak self] in self?.sendEvent("onTap", [:]) }
      PhoneLink.shared.open()
    }
    /// Replaces the plan the watch holds. The watch gets it when it is next near.
    Function("send") { (plan: String) in PhoneLink.shared.send(plan) }
    /// Everything tapped on the watch since the last call.
    Function("taps") { () -> [[String: String]] in PhoneLink.shared.taps() }
  }
}

/// Outlives the JavaScript side, because the system can wake the app in the background with a tap from the watch.
final class PhoneLink: NSObject, WCSessionDelegate {
  static let shared = PhoneLink()
  var changed: (() -> Void)?
  private let key = "watchTaps", queue = DispatchQueue(label: "app.calinbox.watch")
  private var waiting: String?

  func open() {
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  func send(_ plan: String) {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated else { queue.async { self.waiting = plan }; return }
    guard session.isPaired, session.isWatchAppInstalled else { return }
    try? session.updateApplicationContext(["plan": plan])
  }

  func taps() -> [[String: String]] {
    queue.sync {
      let list = UserDefaults.standard.array(forKey: key) as? [[String: String]] ?? []
      UserDefaults.standard.removeObject(forKey: key)
      return list
    }
  }

  private func receive(_ message: [String: Any]) {
    let tap = message.compactMapValues { $0 as? String }
    queue.sync {
      let list = UserDefaults.standard.array(forKey: key) as? [[String: String]] ?? []
      UserDefaults.standard.set(list + [tap], forKey: key)
    }
    changed?()
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    guard state == .activated else { return }
    queue.async { if let plan = self.waiting { self.waiting = nil; self.send(plan) } }
  }
  func sessionDidBecomeInactive(_ session: WCSession) {}
  func sessionDidDeactivate(_ session: WCSession) { session.activate() }
  func sessionWatchStateDidChange(_ session: WCSession) { changed?() }
  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { receive(message) }
  func session(_ session: WCSession, didReceiveUserInfo info: [String: Any]) { receive(info) }
}
