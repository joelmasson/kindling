import AppKit
import ApplicationServices
import Foundation

let editors = ["com.microsoft.VSCode", "com.microsoft.VSCodeInsiders"]
// Static IDs from the Codex extension manifest. A manifest ID is not
// necessarily exposed by VS Code as an Accessibility identifier.
let codexIDs: Set<String> = [
    "codexViewContainer", "codexSecondaryViewContainer",
    "chatgpt.sidebarView", "chatgpt.sidebarSecondaryView",
]
let layoutIDs: Set<String> = [
    "workbench.parts.sidebar", "workbench.parts.auxiliarybar",
    "workbench.parts.panel", "workbench.parts.editor",
]
let leafRoles: Set<String> = [
    "AXStaticText", "AXTextField", "AXTextArea", "AXLink", "AXImage", "AXButton",
    "AXMenuButton", "AXCheckBox", "AXRadioButton", "AXScrollBar", "AXSlider",
]
let structuralAttributes = [kAXChildrenAttribute, kAXVisibleChildrenAttribute, kAXContentsAttribute, kAXSplittersAttribute]
let inputRoles: Set<String> = ["AXTextField", "AXTextArea"]
let agentsControlRoles: Set<String> = ["AXButton", "AXPopUpButton", "AXLink", "AXHeading", "AXToolbar"]
let agentsLabels: Set<String> = ["New Session", "Automations", "Sessions", "Customizations"]

func attribute(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
    var value: CFTypeRef?
    return AXUIElementCopyAttributeValue(element, name as CFString, &value) == .success ? value : nil
}

func frame(_ element: AXUIElement) -> CGRect? {
    guard let position = attribute(element, kAXPositionAttribute),
          let size = attribute(element, kAXSizeAttribute),
          CFGetTypeID(position) == AXValueGetTypeID(),
          CFGetTypeID(size) == AXValueGetTypeID() else { return nil }
    var origin = CGPoint.zero
    var dimensions = CGSize.zero
    guard AXValueGetValue(position as! AXValue, .cgPoint, &origin),
          AXValueGetValue(size as! AXValue, .cgSize, &dimensions) else { return nil }
    return CGRect(origin: origin, size: dimensions)
}

struct Rectangle: Encodable {
    let x: CGFloat
    let y: CGFloat
    let width: CGFloat
    let height: CGFloat
    var rect: CGRect { CGRect(x: x, y: y, width: width, height: height) }

    init(_ rect: CGRect) {
        (x, y, width, height) = (rect.minX, rect.minY, rect.width, rect.height)
    }
}

struct Element: Encodable {
    let index: Int
    let parent: Int?
    let depth: Int
    let via: [String]
    let role: String
    let identifier: String?
    let visibility: String
    let bounds: Rectangle?
    let differsFromWindow: Bool?
    let structuralCounts: [String: Int]
    let agentsLabels: [String]?
    let isWorkbenchComposer: Bool?
}

struct PendingElement {
    let element: AXUIElement
    let parent: Int?
    let depth: Int
    let via: [String]
    let ancestorHidden: Bool
    let enclosingWebAreas: Int
}

func inspectWindow(_ window: AXUIElement, includeInputs: Bool, inspectAgentsWindow: Bool) -> (rows: [Element], truncated: Bool) {
    let windowFrame = frame(window)
    let minimized = attribute(window, kAXMinimizedAttribute) as? Bool == true
    var rows: [Element] = []
    var seen: Set<AXUIElement> = [window]
    var queue = [PendingElement(element: window, parent: nil, depth: 0, via: [],
                                ancestorHidden: minimized, enclosingWebAreas: 0)]
    var cursor = 0
    var truncated = false

    // Breadth-first traversal keeps a large subtree from hiding sibling panes.
    while cursor < queue.count {
        let node = queue[cursor]
        cursor += 1
        let element = node.element
        let role = attribute(element, kAXRoleAttribute) as? String ?? "AXUnknown"
        let isInput = includeInputs && node.enclosingWebAreas >= 1 && inputRoles.contains(role)
        let isAgentsControl = inspectAgentsWindow && node.enclosingWebAreas == 1 && agentsControlRoles.contains(role)
        if leafRoles.contains(role) && !isInput && !isAgentsControl { continue }
        let isWorkbenchComposer = isInput && node.enclosingWebAreas == 1 &&
            [kAXTitleAttribute, kAXDescriptionAttribute, kAXPlaceholderValueAttribute].contains { name in
                guard let label = attribute(element, name) as? String else { return false }
                return label == "Chat Input" || label.hasPrefix("Chat Input (") || label == "Chat with Copilot"
            }
        // Only inspect labels on workbench UI controls. Never query AXValue
        // or read accessibility labels within a nested chat webview.
        var markers = isAgentsControl ? [kAXTitleAttribute, kAXDescriptionAttribute].compactMap { name -> String? in
            guard let label = attribute(element, name) as? String else { return nil }
            return agentsLabels.first { label == $0 || label.hasPrefix($0 + " (") }
        } : []
        if inspectAgentsWindow && role == "AXWebArea" && node.enclosingWebAreas == 0,
           let url = attribute(element, kAXURLAttribute) as? URL,
           url.scheme == "vscode-file" || url.isFileURL,
           url.path.hasSuffix("/vs/sessions/electron-browser/sessions.html") {
            markers.append("sessions.html")
        }
        let identifier = isInput ? nil : [kAXIdentifierAttribute, "AXDOMIdentifier"].lazy
            .compactMap { attribute(element, $0) as? String }
            .first { codexIDs.contains($0) || layoutIDs.contains($0) }
        let bounds = node.depth == 0 ? windowFrame : frame(element)
        let hidden = node.ancestorHidden || attribute(element, "AXHidden") as? Bool == true
        let visibility: String
        let differsFromWindow: Bool?
        if let bounds, let windowFrame {
            differsFromWindow = bounds != windowFrame
            visibility = hidden ? "hidden" : bounds.isEmpty || !bounds.intersects(windowFrame) ? "outside-window" : "in-window"
        } else {
            differsFromWindow = nil
            visibility = hidden ? "hidden" : "unknown"
        }

        var counts: [String: Int] = [:]
        var children: [AXUIElement] = []
        var sources: [AXUIElement: [String]] = [:]
        let webAreas = node.enclosingWebAreas + (role == "AXWebArea" ? 1 : 0)
        if !isInput && !leafRoles.contains(role) && identifier != "workbench.parts.editor" {
            for name in structuralAttributes {
                guard let values = attribute(element, name) as? [CFTypeRef] else { continue }
                let elements = values.filter { CFGetTypeID($0) == AXUIElementGetTypeID() }
                    .map { $0 as! AXUIElement }
                counts[name] = elements.count
                for child in elements {
                    if sources[child] == nil { children.append(child) }
                    sources[child, default: []].append(name)
                }
            }
        }

        let index = rows.count
        rows.append(Element(index: index, parent: node.parent, depth: node.depth, via: node.via,
                            role: role, identifier: identifier, visibility: visibility,
                            bounds: bounds.map(Rectangle.init), differsFromWindow: differsFromWindow,
                            structuralCounts: counts, agentsLabels: markers.isEmpty ? nil : markers,
                            isWorkbenchComposer: isWorkbenchComposer ? true : nil))
        for child in children where !seen.contains(child) {
            guard node.depth < 48, queue.count < 2_000 else {
                truncated = true
                break
            }
            seen.insert(child)
            queue.append(PendingElement(element: child, parent: index, depth: node.depth + 1,
                                        via: sources[child] ?? [], ancestorHidden: hidden, enclosingWebAreas: webAreas))
        }
    }
    return (rows, truncated)
}

var rendererRequests: Set<pid_t> = []

func snapshot(enableRendererAX: Bool, includeInputs: Bool, inspectAgentsWindow: Bool) -> (rows: [Element], status: String) {
    guard let application = NSWorkspace.shared.frontmostApplication,
          let bundleID = application.bundleIdentifier, editors.contains(bundleID) else {
        return ([], "Waiting for VS Code or VS Code Insiders in the foreground.")
    }
    let app = AXUIElementCreateApplication(application.processIdentifier)
    AXUIElementSetMessagingTimeout(app, 0.5)
    if enableRendererAX && rendererRequests.insert(application.processIdentifier).inserted {
        let result = AXUIElementSetAttributeValue(app, "AXManualAccessibility" as CFString, kCFBooleanTrue)
        report("AXManualAccessibility request returned AX status \(result.rawValue).")
        if result == .success { Thread.sleep(forTimeInterval: 1) }
    }
    guard let focused = attribute(app, kAXFocusedWindowAttribute),
          CFGetTypeID(focused) == AXUIElementGetTypeID() else {
        return ([], "VS Code did not expose a focused Accessibility window.")
    }
    let window = focused as! AXUIElement
    let role = attribute(window, kAXRoleAttribute) as? String
    let subrole = attribute(window, kAXSubroleAttribute) as? String
    if role == "AXSheet" || subrole == "AXDialog" || subrole == "AXSystemDialog" ||
        attribute(window, kAXModalAttribute) as? Bool == true {
        return ([], "Waiting for the focused dialog to close.")
    }
    let (rows, truncated) = inspectWindow(window, includeInputs: includeInputs, inspectAgentsWindow: inspectAgentsWindow)
    let roles = Set(rows.map(\.role)).sorted().joined(separator: ", ")
    let candidates = rows.filter { $0.differsFromWindow == true }.count
    let matches = rows.filter { $0.identifier.map(codexIDs.contains) == true }.count
    let limit = truncated ? " Traversal limit reached." : ""
    return (rows, "\(rows.count) elements, \(candidates) with non-window bounds, \(matches) known Codex IDs. Roles: \(roles).\(limit)")
}

struct ComposerDiagnostic: Encodable {
    struct Input: Encodable {
        let role: String
        let bounds: Rectangle
    }

    let sidebar: Rectangle?
    let inputs: [Input]

    init(_ rows: [Element]) {
        sidebar = Geometry(rows).sidebar
        inputs = Self.inputs(in: rows, sidebar: sidebar)
    }

    static func inputs(in rows: [Element], sidebar: Rectangle?) -> [Input] {
        guard let sidebar else {
            return []
        }
        return rows.compactMap { row in
            guard inputRoles.contains(row.role), row.visibility == "in-window",
                  let bounds = row.bounds, sidebar.rect.contains(bounds.rect) else { return nil }
            return Input(role: row.role, bounds: bounds)
        }
    }
}

struct Geometry: Encodable {
    let window: Rectangle?
    let agentsWindow: Bool
    let sidebar: Rectangle?
    let editor: Rectangle?
    let composer: Rectangle?
    let workbenchComposer: Rectangle?

    init(_ rows: [Element]) {
        agentsWindow = isAgentsWindow(agentsWindowMarkers(rows))
        // A native alert can be reported as a focused AXWindow. Require evidence
        // of the VS Code renderer before using its frame to position the overlay.
        guard let root = rows.first, root.visibility == "in-window", let bounds = root.bounds,
              rows.contains(where: { row in
                  row.visibility == "in-window" &&
                      (row.role == "AXWebArea" || row.identifier.map(layoutIDs.contains) == true)
              }) else {
            window = nil
            sidebar = nil
            editor = nil
            composer = nil
            workbenchComposer = nil
            return
        }
        window = bounds
        let windowFrame = bounds.rect
        let editorFrames = rows.compactMap { row -> CGRect? in
            guard row.identifier == "workbench.parts.editor", row.visibility == "in-window",
                  let rect = row.bounds?.rect, windowFrame.contains(rect) else { return nil }
            return rect
        }
        let uniqueEditorFrames = editorFrames.first.flatMap { first in
            editorFrames.allSatisfy { $0 == first } ? Rectangle(first) : nil
        }
        editor = uniqueEditorFrames
        let workbenchInputs = rows.compactMap { row -> Rectangle? in
            guard row.isWorkbenchComposer == true, row.visibility == "in-window",
                  let bounds = row.bounds, windowFrame.contains(bounds.rect) else { return nil }
            return bounds
        }
        workbenchComposer = workbenchInputs.count == 1 ? workbenchInputs[0] : nil
        var candidates: [CGRect] = []
        for row in rows where row.role == "AXWebArea" &&
            row.visibility == "in-window" && row.via.contains(kAXVisibleChildrenAttribute) {
            guard let rect = row.bounds?.rect, windowFrame.contains(rect),
                  rect.width < windowFrame.width * 0.75,
                  min(rect.minX - windowFrame.minX, windowFrame.maxX - rect.maxX) <= windowFrame.width * 0.05
            else { continue }
            var parent = row.parent
            while let index = parent {
                let ancestor = rows[index]
                if ancestor.role == "AXWebArea" {
                    if ancestor.visibility == "in-window" && ancestor.bounds?.rect == rect &&
                        !candidates.contains(rect) {
                        candidates.append(rect)
                    }
                    break
                }
                parent = ancestor.parent
            }
        }
        let sidebarBounds = candidates.count == 1 ? Rectangle(candidates[0]) : nil
        sidebar = sidebarBounds
        let composers = ComposerDiagnostic.inputs(in: rows, sidebar: sidebarBounds).filter { input in
            guard let sidebarBounds else { return false }
            return input.role == "AXTextArea" &&
                input.bounds.width >= sidebarBounds.width * 0.8 &&
                input.bounds.rect.maxY >= sidebarBounds.rect.midY
        }
        composer = composers.count == 1 ? composers[0].bounds : nil
    }
}

func agentsWindowMarkers(_ rows: [Element]) -> Set<String> {
    Set(rows.filter { $0.visibility == "in-window" }.flatMap { $0.agentsLabels ?? [] })
}

func isAgentsWindow(_ markers: Set<String>) -> Bool {
    markers.contains("sessions.html") || (markers.contains("New Session") && markers.contains("Automations"))
}

struct AgentsWindowDiagnostic: Encodable {
    let window: String
    let markers: [String]
}

func report(_ message: String) {
    FileHandle.standardError.write(Data((message + "\n").utf8))
}

let args = Array(CommandLine.arguments.dropFirst())
let watch = args.contains("--watch")
let enableRendererAX = args.contains("--enable-renderer-ax")
let geometryOnly = args.contains("--geometry")
let composerDiagnostic = args.contains("--composer")
let agentsWindowDiagnostic = args.contains("--agents-window")
let delayIndex = args.firstIndex(of: "--delay")
let delay = delayIndex.flatMap { args.dropFirst($0 + 1).first }.flatMap(Double.init)
let options = delayIndex.map { Array(args.prefix($0)) + Array(args.dropFirst($0 + 2)) } ?? args
guard options.allSatisfy({ ["--watch", "--enable-renderer-ax", "--geometry", "--composer", "--agents-window"].contains($0) }),
      [geometryOnly, composerDiagnostic, agentsWindowDiagnostic].filter({ $0 }).count <= 1,
      delayIndex == nil || (delay.map { (0...60).contains($0) } ?? false) else {
    report("Usage: kindling-codex-ax [--watch] [--geometry | --composer | --agents-window] [--enable-renderer-ax] [--delay SECONDS]")
    exit(2)
}
guard AXIsProcessTrusted() else {
    report("Accessibility access required. In System Settings → Privacy & Security → Accessibility, allow the terminal running this probe or the probe executable if macOS lists it. Then relaunch.")
    exit(1)
}

if let delay { Thread.sleep(forTimeInterval: delay) }

let encoder = JSONEncoder()
encoder.outputFormatting = watch ? [.sortedKeys] : [.prettyPrinted, .sortedKeys]
var previous: Data?
var previousStatus: String?
repeat {
    let result = snapshot(enableRendererAX: enableRendererAX, includeInputs: geometryOnly || composerDiagnostic, inspectAgentsWindow: geometryOnly || agentsWindowDiagnostic)
    if !geometryOnly && !composerDiagnostic && !agentsWindowDiagnostic && result.status != previousStatus {
        report(result.status)
        previousStatus = result.status
    }
    let data: Data
    if geometryOnly {
        data = try encoder.encode(Geometry(result.rows))
    } else if composerDiagnostic {
        data = try encoder.encode(ComposerDiagnostic(result.rows))
    } else if agentsWindowDiagnostic {
        let markers = agentsWindowMarkers(result.rows)
        let detected = isAgentsWindow(markers)
        data = try encoder.encode(AgentsWindowDiagnostic(window: detected ? "agents" : "unknown", markers: markers.sorted()))
    } else {
        data = try encoder.encode(result.rows)
    }
    if data != previous {
        print(String(decoding: data, as: UTF8.self))
        fflush(stdout)
        previous = data
    }
    if !watch { break }
    Thread.sleep(forTimeInterval: 0.75)
} while true
