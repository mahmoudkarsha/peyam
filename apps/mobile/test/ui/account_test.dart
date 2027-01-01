import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/account.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/domain/models/me.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/files/attachment_source.dart';

import '../../testing/app.dart';
import '../../testing/fakes/api_error.dart';
import '../../testing/fakes/me.dart';

Me _protected() => Me(
  id: 'user-1',
  email: 'sara@example.com',
  name: 'Sara',
  activeOrganizationId: 'org-1',
  hasSecondStep: true,
  organizations: testMe().organizations,
);

void main() {
  Future<TestApp> open(WidgetTester tester, String route, [Me? who]) async {
    final app = TestApp(SignedIn(who ?? testMe()));
    await app.pump(tester, route: route);
    return app;
  }

  Future<void> tap(WidgetTester tester, TestApp app, Finder finder) async {
    await tester.ensureVisible(finder);
    await app.settle(tester);
    await tester.tap(finder);
    await app.settle(tester);
  }

  testWidgets('a new picture is taken, chosen and removed', (tester) async {
    final app = await open(tester, '/settings/account');
    app.media.chosen = const [
      Attachment(
        path: 'me.jpg',
        name: 'me.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 5,
      ),
    ];

    await tap(tester, app, find.text('Change picture'));
    expect(find.text('Remove picture'), findsNothing);
    await tap(tester, app, find.text('Camera'));
    await tap(tester, app, find.text('Change picture'));
    await tap(tester, app, find.text('Photos and videos'));
    await tap(tester, app, find.text('Change picture'));
    await tap(tester, app, find.text('Remove picture'));

    expect(app.media.calls, ['pick camera', 'pick gallery']);
    expect(app.account.calls, containsAll(['picture me.jpg', 'noPicture']));
  });

  testWidgets('a refused camera and a failure are said', (tester) async {
    final app = await open(tester, '/settings/account');
    app.media.failure = const PermissionRefused();

    await tap(tester, app, find.text('Change picture'));
    await tap(tester, app, find.text('Camera'));
    expect(find.textContaining("isn't allowed"), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    await app.settle(tester);

    app.media.failure = testApiError();
    await tap(tester, app, find.text('Change picture'));
    await tap(tester, app, find.text('Camera'));
    expect(find.textContaining('Network error'), findsOneWidget);
  });

  testWidgets('a changed name and bio are saved', (tester) async {
    final app = await open(tester, '/settings/account');
    app.account.ownProfile = const Profile(handle: 'sara');

    await tester.enterText(find.widgetWithText(TextField, 'Display name'), 'S');
    await tester.enterText(find.byType(TextField).last, 'New bio');
    await tap(tester, app, find.text('Save'));

    expect(app.account.calls, containsAll(['describe New bio', 'rename S']));
    expect(find.text('Profile saved'), findsOneWidget);
    expect(app.session.calls, contains('restore'));
  });

  testWidgets('new recovery codes are asked for, shown and copied', (
    tester,
  ) async {
    final copied = <Object?>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') copied.add(call.arguments);
        return null;
      },
    );
    final app = await open(tester, '/settings/second-step', _protected());

    await tap(tester, app, find.text('New recovery codes'));
    await tap(tester, app, find.text('Cancel'));
    expect(find.text('The second step is on.'), findsOneWidget);

    await tap(tester, app, find.text('New recovery codes'));
    await tester.enterText(find.byType(TextField), 'long-password');
    await tap(tester, app, find.byType(FilledButton));
    await tap(tester, app, find.text('Copy'));

    expect(app.account.calls, contains('newCodes long-password'));
    expect(copied, [
      {'text': 'aaaaa-11111\nbbbbb-22222'},
    ]);
    await tap(tester, app, find.text('I saved them'));
    expect(find.text('The second step is on.'), findsOneWidget);
  });

  testWidgets('the key for the authenticator app is copied', (tester) async {
    final app = await open(tester, '/settings/second-step');

    await tester.enterText(find.byType(TextField), 'long-password');
    await tap(tester, app, find.text('Turn on'));
    await tap(tester, app, find.text('Copy the key'));

    expect(find.text('Copied'), findsOneWidget);
  });
}
