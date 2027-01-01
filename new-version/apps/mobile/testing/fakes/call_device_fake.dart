import 'package:mobile/data/services/call_device.dart';

/// A phone that allows what the test says.
class CallDeviceFake implements CallDevice {
  /// What was called, in order.
  final calls = <String>[];

  /// The person allows the microphone.
  bool microphone = true;

  /// The person allows the camera.
  bool camera = true;

  /// The ringing now.
  RingTone? tone;

  @override
  Future<void> prepare() async => calls.add('prepare');

  @override
  Future<bool> askMicrophone() async => microphone;

  @override
  Future<bool> askCamera() async => camera;

  @override
  bool get canShareScreen => true;

  @override
  Future<bool> askScreenCapture() async => true;

  @override
  Future<void> inCall({
    required bool video,
    required bool sharing,
    required bool recorded,
    required bool atEar,
  }) async => calls.add('inCall $video $sharing $recorded $atEar');

  @override
  Future<void> callOver() async => calls.add('callOver');

  @override
  Future<void> ring(RingTone? next) async => tone = next;
}
