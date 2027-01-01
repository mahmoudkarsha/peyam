import 'package:flutter_test/flutter_test.dart';
import 'package:livekit_client/livekit_client.dart' as lk;
import 'package:mobile/data/services/call_media.dart';

void main() {
  test('why the media server disconnected says how the call went on', () {
    const expected = {
      lk.DisconnectReason.participantRemoved: RoomState.removed,
      lk.DisconnectReason.roomDeleted: RoomState.deleted,
      lk.DisconnectReason.duplicateIdentity: RoomState.elsewhere,
      lk.DisconnectReason.serverShutdown: RoomState.lost,
      lk.DisconnectReason.disconnected: RoomState.lost,
    };
    for (final MapEntry(key: reason, value: state) in expected.entries) {
      expect(disconnectedAs(reason), state, reason: '$reason');
    }
    expect(disconnectedAs(null), RoomState.lost);
    // This phone left by itself: nothing is said.
    expect(disconnectedAs(lk.DisconnectReason.clientInitiated), isNull);
  });
}
