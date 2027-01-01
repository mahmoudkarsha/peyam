import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/calls/call_repository_remote.dart';
import 'package:mobile/data/services/api_client.dart';
import 'package:mobile/data/services/call_media.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';

import 'api_adapter.dart';
import 'call_device_fake.dart';
import 'call_media_fake.dart';
import 'live_connection_fake.dart';
import 'session_store_fake.dart';
import 'system_calls_fake.dart';

const _azad = {'userId': 'user-2', 'name': 'Azad'};

/// A direct conversation with Azad.
final directTalk = Conversation(
  id: 'c1',
  type: ConversationType.direct,
  myRole: ConversationRole.member,
  memberCount: 2,
  lastNumber: 0,
  unreadCount: 0,
  lastActivityAt: DateTime(2027),
  otherMember: const Person(userId: 'user-2', name: 'Azad'),
);

/// A call as the API sends it.
Map<String, Object?> wireCall({
  String route = 'DIRECT',
  bool recorded = false,
  bool video = false,
  String myState = 'RINGING',
  String? group,
}) => {
  'id': 'call-1',
  'conversationId': 'c1',
  'conversationName': ?group,
  'route': route,
  'status': 'RINGING',
  'myState': myState,
  'video': video,
  'recorded': recorded,
  'startedBy': _azad,
  'participants': [_azad],
  'offer': 'their-offer',
  'startedAt': '2027-01-01T10:00:00.000Z',
};

/// The way into a call as the API sends it.
Map<String, Object?> wireConnection({
  String route = 'DIRECT',
  bool recorded = false,
  bool video = false,
}) => {
  'callId': 'call-1',
  'conversationId': 'c1',
  'route': route,
  'video': video,
  'recorded': recorded,
  if (route == 'MEDIA_SERVER')
    'mediaServer': {
      'url': 'wss://media.example.com',
      'token': 'media-token',
      'expiresAt': '2027-01-01T10:10:00.000Z',
    },
};

/// The call repository of "me" with the phone and the server pretended.
class CallRig {
  /// The way into a call that the server gives.
  var connection = wireConnection();

  /// The pretended API.
  final api = ApiAdapter({
    'GET /v1/calls': const Answer({'items': <Object>[]}),
    'GET /v1/relay-credentials': const Answer({
      'iceServers': [
        {
          'urls': ['turn:relay.example.com'],
        },
      ],
      'expiresAt': '2027-01-01T11:00:00.000Z',
    }),
  });

  /// The live connection.
  final live = LiveConnectionFake()..isConnected = true;

  /// The connections and rooms.
  final media = CallMediaFake();

  /// The phone.
  final device = CallDeviceFake();

  /// The phone's call screen.
  final system = SystemCallsFake();

  /// What was said to the person.
  final notices = <CallNotice>[];

  /// The one under test.
  late final CallRepositoryRemote calls;

  /// Makes the repository and starts it.
  Future<CallRepositoryRemote> start() async {
    live.answer = (type, data) => type == 'CALL_START'
        ? {'ok': true, 'connection': connection}
        : {'ok': true};
    final client = ApiClient(
      baseUrl: 'https://api.example.com',
      store: SessionStoreFake('t'),
      language: () => 'en',
      report: (_) {},
      adapter: api,
    );
    calls = CallRepositoryRemote(
      userId: 'me',
      calls: client.sdk.getCallsApi(),
      settings: client.sdk.getOrganizationSettingsApi(),
      live: live,
      media: media,
      device: device,
      system: system,
      interruptionTime: const Duration(milliseconds: 20),
    );
    calls.notices.listen(notices.add);
    addTearDown(() async {
      await calls.dispose();
      client.close();
    });
    await calls.start();
    return calls;
  }

  /// A call in a room with Azad in it, as it is once answered.
  Future<void> inRoom({bool video = false}) async {
    connection = wireConnection(route: 'MEDIA_SERVER', video: video);
    await calls.call(directTalk, video: video);
    media.media.others = ['user-2'];
    media.media.happen(RoomState.changed);
  }

  /// A direct call that was answered and is connected.
  Future<void> connected({bool video = false}) async {
    await calls.call(directTalk, video: video);
    media.direct.change(PeerState.connected);
  }

  /// The types that went over the live connection.
  List<String> get sent => [for (final (type, _) in live.sent) type];

  /// Lets what waits happen.
  Future<void> wait() => Future<void>.delayed(const Duration(milliseconds: 60));
}
