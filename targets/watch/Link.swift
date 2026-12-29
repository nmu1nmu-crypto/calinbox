import Foundation
import WatchConnectivity
import WidgetKit

/// Keeps the plan the phone last sent, and passes back what was tapped here.
final class Link: NSObject, ObservableObject, WCSessionDelegate {
  @Published var plan = Sample.plan ?? Plan.load()

  override init() {
    super.init()
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  func take(_ item: Plan.Item) {
    if let k = plan.items.firstIndex(where: { $0.key == item.key }) {
      plan.items[k].open = false
      plan.items[k].driver = "You"
    }
    keep()
    send(["do": "take", "id": item.id, "day": item.day])
  }

  func answer(_ ask: Plan.Ask, _ yes: Bool) {
    plan.asks?.removeAll { $0.id == ask.id }
    keep()
    send(["do": "answer", "id": ask.id, "on": yes ? "1" : "0"])
  }

  func tick(_ thing: Plan.Pack) {
    guard let k = plan.pack.firstIndex(where: { $0.id == thing.id }) else { return }
    plan.pack[k].on.toggle()
    keep()
    send(["do": "tick", "id": thing.event, "day": thing.day, "title": thing.title, "on": plan.pack[k].on ? "1" : "0"])
  }

  private func keep() {
    plan.save()
    WidgetCenter.shared.reloadAllTimelines()
  }

  /// Straight away when the phone is near. Otherwise it waits in a queue until the phone is back.
  private func send(_ message: [String: String]) {
    let session = WCSession.default
    guard session.activationState == .activated, session.isReachable else { session.transferUserInfo(message); return }
    session.sendMessage(message, replyHandler: nil) { _ in session.transferUserInfo(message) }
  }

  private func receive(_ context: [String: Any]) {
    guard let json = context["plan"] as? String, let fresh = Plan.decode(json) else { return }
    DispatchQueue.main.async {
      self.plan = fresh
      self.keep()
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    if state == .activated { receive(session.receivedApplicationContext) }
  }
  func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) { receive(context) }
}
