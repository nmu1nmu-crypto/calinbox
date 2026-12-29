import SwiftUI

@main
struct CalInboxWatchApp: App {
  @StateObject private var link = Link()

  var body: some Scene {
    WindowGroup {
      TimelineView(.everyMinute) { time in
        Pages(now: time.date).environmentObject(link)
      }
    }
  }
}

struct Pages: View {
  @EnvironmentObject var link: Link
  let now: Date
  @State private var page = Sample.page

  /// One navigation bar for every page. A bar per page makes watchOS stop the app as soon as there is a plan to show.
  /// Small white titles beside the clock, which leaves the room to the plan.
  var body: some View {
    NavigationStack {
      TabView(selection: $page) {
        NextPage(now: now).tag(0)
        TodayPage(now: now).tag(1)
        if !link.plan.pack.isEmpty { PackPage().tag(2) }
      }
      .tabViewStyle(.verticalPage)
      .navigationTitle { Text(title).foregroundStyle(.white) }
      .navigationBarTitleDisplayMode(.inline)
    }
    .onChange(of: link.plan.pack.isEmpty) { _, empty in if empty && page == 2 { page = 0 } }
  }

  private var title: String { page == 0 ? (link.plan.asks?.isEmpty == false ? "Can you help?" : "Next up") : page == 1 ? "Today" : link.plan.packTitle }
}

struct NextPage: View {
  @EnvironmentObject var link: Link
  let now: Date

  var body: some View {
    if let ask = link.plan.asks?.first {
      AskCard(ask: ask)
    } else if let item = link.plan.next(after: now) {
      VStack(spacing: 7) {
        VStack(alignment: .leading, spacing: 1) {
          Text(item.time).font(.title2.bold()).minimumScaleFactor(0.7)
          Spacer(minLength: 2)
          Text(item.title).font(.headline).lineLimit(2)
          Text(note(item)).font(.footnote.weight(.medium)).lineLimit(1)
        }
        .foregroundStyle(Color.ink)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(Color(hex: item.color), in: RoundedRectangle(cornerRadius: 14))
        .accessibilityElement(children: .combine)

        if item.open {
          Button { link.take(item) } label: {
            Text("I’ll take \(item.kid)").font(.body.bold()).lineLimit(1).minimumScaleFactor(0.7)
              .frame(maxWidth: .infinity, minHeight: 44).foregroundStyle(Color.ink)
              .background(Color.white, in: RoundedRectangle(cornerRadius: 14))
          }
          .buttonStyle(.plain)
        } else if !item.driver.isEmpty {
          Text(item.driver == "You" ? "You’re taking \(item.kid)" : "\(item.driver) is taking \(item.kid)")
            .font(.footnote.weight(.semibold)).lineLimit(2).multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, minHeight: 38)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 14))
        }
      }
    } else {
      Empty(title: "Nothing coming up", note: "Open CalInbox on your phone to bring in the latest plan.")
    }
  }

  private func note(_ item: Plan.Item) -> String {
    let when = item.date == Plan.day(now) ? "" : item.date == Plan.day(now.addingTimeInterval(86400)) ? "Tomorrow" : item.start.formatted(.dateTime.weekday(.wide))
    return [when, item.place.isEmpty ? item.kid : item.place].filter { !$0.isEmpty }.joined(separator: ", ")
  }
}

/// Comes before the next event, because someone is waiting for the answer.
struct AskCard: View {
  @EnvironmentObject var link: Link
  let ask: Plan.Ask

  var body: some View {
    VStack(spacing: 7) {
      VStack(alignment: .leading, spacing: 1) {
        Text(ask.title).font(.headline).lineLimit(2).minimumScaleFactor(0.8)
        Spacer(minLength: 2)
        Text(ask.note).font(.footnote.weight(.semibold)).lineLimit(1)
        Text(ask.when).font(.footnote.weight(.medium)).lineLimit(1)
        Text("From \(ask.from)").font(.footnote.weight(.medium)).lineLimit(1)
      }
      .foregroundStyle(Color.ink)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
      .padding(.horizontal, 12)
      .padding(.vertical, 9)
      .background(Color(hex: ask.color), in: RoundedRectangle(cornerRadius: 14))
      .accessibilityElement(children: .combine)

      HStack(spacing: 6) {
        button("I can’t", Color.card, .white) { link.answer(ask, false) }
        button("Yes", .white, Color.ink) { link.answer(ask, true) }
      }
    }
  }

  private func button(_ title: String, _ back: Color, _ front: Color, _ act: @escaping () -> Void) -> some View {
    Button(action: act) {
      Text(title).font(.body.bold()).lineLimit(1).minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, minHeight: 44).foregroundStyle(front)
        .background(back, in: RoundedRectangle(cornerRadius: 14))
    }
    .buttonStyle(.plain)
  }
}

struct TodayPage: View {
  @EnvironmentObject var link: Link
  let now: Date

  var body: some View {
    let items = link.plan.on(now)
    if items.isEmpty {
      Empty(title: "Nothing planned today", note: "")
    } else {
      ScrollView {
        VStack(spacing: 6) {
          ForEach(items, id: \.key) { item in
            HStack(spacing: 9) {
              Capsule().fill(Color(hex: item.color)).frame(width: 5)
              VStack(alignment: .leading, spacing: 1) {
                Text(item.title).font(.body.bold()).lineLimit(2)
                Text(line(item)).font(.footnote).foregroundStyle(Color.quiet)
              }
              Spacer(minLength: 0)
            }
            .padding(9)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 14))
            .accessibilityElement(children: .combine)
          }
        }
      }
    }
  }

  private func line(_ item: Plan.Item) -> String {
    [item.time, item.kid, item.open ? "no driver" : item.driver].filter { !$0.isEmpty }.joined(separator: ", ")
  }
}

struct PackPage: View {
  @EnvironmentObject var link: Link

  var body: some View {
    ScrollView {
      VStack(spacing: 6) {
        ForEach(link.plan.pack) { thing in
          Button { link.tick(thing) } label: {
            HStack(spacing: 9) {
              Image(systemName: thing.on ? "checkmark.square.fill" : "square").font(.title3).foregroundStyle(Color(hex: thing.color))
              Text(thing.title).font(.body.weight(.semibold)).lineLimit(2)
              Spacer(minLength: 0)
            }
            .padding(.horizontal, 10)
            .frame(minHeight: 46)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 14))
          }
          .buttonStyle(.plain)
          .accessibilityAddTraits(thing.on ? .isSelected : [])
        }
      }
    }
  }
}

struct Empty: View {
  let title: String
  let note: String

  var body: some View {
    VStack(spacing: 6) {
      Text(title).font(.headline)
      if !note.isEmpty { Text(note).font(.footnote).foregroundStyle(Color.quiet) }
    }
    .multilineTextAlignment(.center)
    .padding()
  }
}
