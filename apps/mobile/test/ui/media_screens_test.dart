import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/ui/messages/widgets/message_bubble.dart';

import '../../testing/app.dart';
import '../../testing/chats.dart';
import '../../testing/fakes/me.dart';

const _photo = FileRef(
  id: 'f1',
  name: 'photo.jpg',
  contentType: 'image/jpeg',
  sizeBytes: 100,
);

void main() {
  Future<TestApp> open(WidgetTester tester, Message message) async {
    final app = TestApp(SignedIn(testMe()))
      ..chat.current = ChatSnapshot(
        conversations: [testDirect()],
        histories: {
          'c1': History(isLoaded: true, messages: [message]),
        },
        isLoaded: true,
        isConnected: true,
      );
    await app.pump(tester, route: '/chats/c1');
    return app;
  }

  testWidgets('a photo opens in full size and is saved and shared', (
    tester,
  ) async {
    final app = await open(
      tester,
      testMessage(1, text: null, type: MessageType.image, file: _photo),
    );

    await tester.tap(find.byType(PictureThumbnail));
    await app.settle(tester);
    expect(find.byType(InteractiveViewer), findsOneWidget);
    await tester.tap(find.byTooltip('Save'));
    await app.settle(tester);
    expect(find.text('File saved'), findsOneWidget);
    await tester.tap(find.byTooltip('Share'));
    await app.settle(tester);

    expect(app.media.calls, containsAll(['save f1', 'share f1']));
  });

  testWidgets('the file of a message is saved and shared from its menu', (
    tester,
  ) async {
    final app = await open(
      tester,
      testMessage(1, text: null, type: MessageType.file, file: _photo),
    );

    for (final action in ['Save', 'Share']) {
      await tester.tap(find.byTooltip('Actions for photo.jpg'));
      await app.settle(tester);
      await tester.tap(find.text(action));
      await app.settle(tester);
    }

    expect(app.media.calls, containsAll(['save f1', 'share f1']));
  });
}
