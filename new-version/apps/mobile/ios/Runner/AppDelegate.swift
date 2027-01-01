import AVFAudio
import Flutter
import PushKit
import UIKit
import flutter_callkit_incoming

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate, PKPushRegistryDelegate {
  private var voip: PKPushRegistry?

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // Calls that ring while the app is closed come through PushKit. The server
    // can't send such pushes yet (see README.md).
    let registry = PKPushRegistry(queue: .main)
    registry.delegate = self
    registry.desiredPushTypes = [.voIP]
    voip = registry
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "CallChannel") {
      CallChannel.register(with: registrar.messenger())
    }
  }

  func pushRegistry(
    _ registry: PKPushRegistry, didUpdate pushCredentials: PKPushCredentials, for type: PKPushType
  ) {
    let token = pushCredentials.token.map { String(format: "%02x", $0) }.joined()
    SwiftFlutterCallkitIncomingPlugin.sharedInstance?.setDevicePushTokenVoIP(token)
  }

  func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
    SwiftFlutterCallkitIncomingPlugin.sharedInstance?.setDevicePushTokenVoIP("")
  }

  // Apple ends an app that gets a VoIP push and shows no call.
  func pushRegistry(
    _ registry: PKPushRegistry, didReceiveIncomingPushWith payload: PKPushPayload,
    for type: PKPushType, completion: @escaping () -> Void
  ) {
    let values = payload.dictionaryPayload
    let video = "\(values["video"] ?? "")" == "true"
    let data = flutter_callkit_incoming.Data(
      id: values["callId"] as? String ?? UUID().uuidString,
      nameCaller: values["callerName"] as? String ?? "",
      handle: "",
      type: video ? 1 : 0)
    guard let plugin = SwiftFlutterCallkitIncomingPlugin.sharedInstance else {
      completion()
      return
    }
    plugin.showCallkitIncoming(data, fromPushKit: true, completion: completion)
  }
}

/// What a call needs of the phone: the screen that stays on, and the sensor at
/// the ear. CallKit and the background modes keep the call alive.
enum CallChannel {
  static func register(with messenger: FlutterBinaryMessenger) {
    let channel = FlutterMethodChannel(name: "app/call", binaryMessenger: messenger)
    channel.setMethodCallHandler { call, result in
      switch call.method {
      case "inCall":
        let values = call.arguments as? [String: Any]
        UIApplication.shared.isIdleTimerDisabled = true
        UIDevice.current.isProximityMonitoringEnabled = values?["atEar"] as? Bool ?? false
        result(nil)
      case "callOver":
        UIApplication.shared.isIdleTimerDisabled = false
        UIDevice.current.isProximityMonitoringEnabled = false
        result(nil)
      case "messagesChannel":
        result(nil)
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }
}
