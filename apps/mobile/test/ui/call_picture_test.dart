import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/calls/widgets/call_picture.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';

import '../../testing/fakes/call_media_fake.dart';

List<CallMember> _members(int count, {int? speaking, int? sharing}) => [
  for (var i = 0; i < count; i++)
    CallMember(
      person: Person(userId: 'user-$i', name: 'Person $i'),
      isSelf: i == 0,
      isSpeaking: i == speaking,
      screen: i == sharing ? const FakeFeed('screen') : null,
    ),
];

Future<void> _show(WidgetTester tester, List<CallMember> members) =>
    tester.pumpWidget(
      MaterialApp(
        theme: appTheme(Brightness.light),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: CallStage(
            call: CallSession(
              phase: CallPhase.active,
              conversationId: 'c1',
              title: 'Team',
              video: true,
              isGroup: true,
              startedBy: 'user-0',
              members: members,
            ),
          ),
        ),
      ),
    );

/// The one that fills the stage: the first tile above the strip.
CallTile _large(WidgetTester tester) =>
    tester.widget<CallTile>(find.byType(CallTile).first);

void main() {
  testWidgets('up to six people stand in a grid', (tester) async {
    for (final count in [3, 6]) {
      await _show(tester, _members(count, speaking: 2));

      expect(find.byType(GridView), findsOneWidget, reason: '$count');
      expect(find.byType(ListView), findsNothing, reason: '$count');
      expect(find.byType(CallTile), findsNWidgets(count), reason: '$count');
    }
  });

  testWidgets('from seven on the speaker is large', (tester) async {
    await _show(tester, _members(7, speaking: 4));

    // A grid view is no list view: this is the strip below.
    expect(find.byType(GridView), findsNothing);
    expect(find.byType(ListView), findsOneWidget);
    expect(_large(tester).member.person.userId, 'user-4');
    expect(_large(tester).screen, isFalse);
  });

  testWidgets('a shared screen comes before everything', (tester) async {
    for (final count in [2, 8]) {
      await _show(tester, _members(count, speaking: 0, sharing: 1));

      expect(find.byType(GridView), findsNothing, reason: '$count');
      expect(_large(tester).member.person.userId, 'user-1', reason: '$count');
      expect(_large(tester).screen, isTrue, reason: '$count');
    }
  });
}
