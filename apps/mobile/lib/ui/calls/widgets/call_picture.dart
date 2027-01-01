import 'package:material_ui/material_ui.dart';
import 'package:mobile/domain/models/call.dart';
import 'package:mobile/domain/models/chat.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';
import 'package:mobile/ui/core/themes/app_theme.dart';
import 'package:mobile/ui/core/ui/avatar.dart';
import 'package:mobile/ui/core/ui/video_scope.dart';

/// The name of somebody in a call, as the person reads it.
String memberName(AppLocalizations l10n, CallMember member) =>
    member.isSelf ? l10n.callYou : member.person.name;

/// One person of a call, or their screen: the picture or the first letter, the
/// name, and whether the microphone is off.
class CallTile extends StatelessWidget {
  /// With [screen], their shared screen instead of the camera.
  const CallTile({required this.member, this.screen = false, super.key});

  /// Who.
  final CallMember member;

  /// Their screen.
  final bool screen;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final name = memberName(l10n, member);
    final feed = screen ? member.screen : member.camera;
    final draw = VideoScope.of(context)?.view;
    return Semantics(
      container: true,
      image: feed != null,
      label: [
        if (screen)
          l10n.callScreenPicture(name)
        else if (feed != null)
          l10n.callCameraPicture(name)
        else
          name,
        if (!screen && !member.isMicrophoneOn) l10n.callMicOff,
      ].join(', '),
      excludeSemantics: true,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(Sizes.cardCorner),
        child: ColoredBox(
          color: context.colors.surfaceContainerHigh,
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (feed != null && draw != null)
                draw(feed, mirror: member.isSelf && !screen, contain: screen)
              else
                Center(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Avatar(
                      name: member.person.name,
                      pictureId: member.person.pictureFileId,
                      radius: 36,
                    ),
                  ),
                ),
              PositionedDirectional(
                start: Space.xs,
                end: Space.xs,
                bottom: Space.xs,
                child: Align(
                  alignment: AlignmentDirectional.bottomStart,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: context.colors.surface,
                      borderRadius: BorderRadius.circular(Sizes.corner),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: Space.s,
                        vertical: Space.xs,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        spacing: Space.xs,
                        children: [
                          if (!member.isMicrophoneOn)
                            const Icon(Icons.mic_off, size: 16),
                          Flexible(
                            child: Text(
                              name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: context.texts.bodySmall,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              if (member.isSpeaking)
                IgnorePointer(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      border: Border.all(
                        color: context.statusColors.success,
                        width: 3,
                      ),
                      borderRadius: BorderRadius.circular(Sizes.cardCorner),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The pictures of a call: one large with the own one in a corner between two,
/// a grid or the speaker in a group, and a shared screen before everything.
class CallStage extends StatelessWidget {
  /// Of a call that is on its way or running.
  const CallStage({required this.call, super.key});

  /// The call.
  final CallSession call;

  @override
  Widget build(BuildContext context) {
    final members = call.members;
    final others = members.where((m) => !m.isSelf).toList();
    final sharer = others.where((m) => m.screen != null).firstOrNull;
    if (sharer != null) {
      return _stage(CallTile(member: sharer, screen: true), members);
    }
    if (!call.isGroup) {
      final own = members.where((m) => m.isSelf).firstOrNull;
      final other = others.firstOrNull;
      return Stack(
        fit: StackFit.expand,
        children: [
          CallTile(member: other ?? _other()),
          if (own?.camera != null)
            PositionedDirectional(
              end: Space.s,
              top: Space.s,
              width: 104,
              height: 144,
              child: CallTile(member: own!),
            ),
        ],
      );
    }
    if (members.isEmpty) return CallTile(member: _other());
    if (members.length > 6) {
      final speaker =
          others.where((m) => m.isSpeaking).firstOrNull ?? others.first;
      return _stage(CallTile(member: speaker), [
        for (final m in members)
          if (m != speaker) m,
      ]);
    }
    return LayoutBuilder(
      builder: (context, box) {
        final columns = members.length <= 2 ? 1 : 2;
        final rows = (members.length / columns).ceil();
        return GridView.count(
          crossAxisCount: columns,
          mainAxisSpacing: Space.s,
          crossAxisSpacing: Space.s,
          childAspectRatio:
              ((box.maxWidth - (columns - 1) * Space.s) / columns) /
              ((box.maxHeight - (rows - 1) * Space.s) / rows).clamp(
                96,
                double.infinity,
              ),
          children: [
            for (final m in members)
              CallTile(key: ValueKey(m.person.userId), member: m),
          ],
        );
      },
    );
  }

  /// Before anybody is there: whom the call is with.
  CallMember _other() => CallMember(
    person: Person(
      userId: '',
      name: call.title,
      pictureFileId: call.pictureFileId,
    ),
  );

  Widget _stage(Widget large, List<CallMember> strip) => Column(
    spacing: Space.s,
    children: [
      Expanded(
        child: SizedBox(width: double.infinity, child: large),
      ),
      SizedBox(
        height: 112,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: strip.length,
          separatorBuilder: (_, _) => const SizedBox(width: Space.s),
          itemBuilder: (_, i) => SizedBox(
            width: 96,
            child: CallTile(
              key: ValueKey(strip[i].person.userId),
              member: strip[i],
            ),
          ),
        ),
      ),
    ],
  );
}
