import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../core/i18n.dart';
import '../state/session.dart';
import 'common.dart';
import 'theme.dart';

/// Brand gradient (the web's auth panel): primary into violet.
LinearGradient brandGradient(BuildContext context) {
  final c = AppColors.of(context);
  return LinearGradient(
    colors: [c.primary, oklch(0.5, 0.2, 300), oklch(0.45, 0.18, 320)],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );
}

/// Logo tile and app name.
class Brand extends StatelessWidget {
  const Brand({super.key, this.light = false});
  final bool light;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(
          color: light ? Colors.white : null,
          gradient: light ? null : brandGradient(context),
          borderRadius: BorderRadius.circular(Radii.md),
        ),
        child: Icon(LucideIcons.messageCircle, size: 20, color: light ? c.primary : Colors.white),
      ),
      const SizedBox(width: 10),
      Text('Messenger', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: light ? Colors.white : c.foreground)),
    ]);
  }
}

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
        body: Container(
          decoration: BoxDecoration(gradient: brandGradient(context)),
          alignment: Alignment.center,
          child: const Column(mainAxisSize: MainAxisSize.min, children: [
            Brand(light: true),
            SizedBox(height: 28),
            SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)),
          ]),
        ),
      );
}

/// Shared layout, as the web's AuthLayout: a brand panel with a chat preview, then the form card
/// and the language chips.
class AuthScaffold extends ConsumerWidget {
  const AuthScaffold({super.key, required this.title, required this.children, this.subtitle});
  final String title;
  final String? subtitle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final c = AppColors.of(context);
    final code = ref.watch(sessionProvider.select((s) => s.translations?.code ?? 'ku'));
    final top = MediaQuery.paddingOf(context).top;
    return Scaffold(
      body: SingleChildScrollView(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Container(
            decoration: BoxDecoration(gradient: brandGradient(context)),
            padding: EdgeInsets.fromLTRB(24, top + 20, 24, 56),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Brand(light: true),
              const SizedBox(height: 22),
              Text(t('auth.tagline'), style: const TextStyle(color: Colors.white, fontSize: 24, height: 1.2, fontWeight: FontWeight.w600, letterSpacing: -0.4)),
              const SizedBox(height: 18),
              ExcludeSemantics(child: _PreviewBubbles(hello: t('auth.previewHello'), reply: t('auth.previewReply'))),
            ]),
          ),
          Transform.translate(
            offset: const Offset(0, -32),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
                    decoration: BoxDecoration(
                      color: c.card,
                      borderRadius: BorderRadius.circular(Radii.xxl),
                      border: Border.all(color: c.border),
                      boxShadow: const [BoxShadow(color: Color(0x1A000000), blurRadius: 24, offset: Offset(0, 8))],
                    ),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      Text(title, style: Theme.of(context).textTheme.headlineSmall),
                      if (subtitle != null) ...[
                        const SizedBox(height: 4),
                        Text(subtitle!, style: TextStyle(color: c.mutedForeground)),
                      ],
                      const SizedBox(height: 20),
                      ...children,
                    ]),
                  ),
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            child: Wrap(
              alignment: WrapAlignment.center,
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final l in supportedLocales)
                  ChoiceChip(label: Text(l.label), selected: code == l.code, onSelected: (_) => ref.read(sessionProvider.notifier).setLocale(l.code)),
              ],
            ),
          ),
        ]),
      ),
    );
  }
}

class _PreviewBubbles extends StatelessWidget {
  const _PreviewBubbles({required this.hello, required this.reply});
  final String hello;
  final String reply;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.of(context);
    const r = Radius.circular(18);
    const s = Radius.circular(6);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.16), borderRadius: const BorderRadiusDirectional.only(topStart: s, topEnd: r, bottomStart: r, bottomEnd: r)),
          child: Text('👋 $hello', style: const TextStyle(color: Colors.white, fontSize: 14)),
        ),
      ),
      const SizedBox(height: 8),
      Align(
        alignment: AlignmentDirectional.centerEnd,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadiusDirectional.only(topStart: r, topEnd: s, bottomStart: r, bottomEnd: r)),
          child: Text(reply, style: TextStyle(color: c.primary, fontSize: 14)),
        ),
      ),
    ]);
  }
}

class ServerScreen extends ConsumerStatefulWidget {
  const ServerScreen({super.key});
  @override
  ConsumerState<ServerScreen> createState() => _ServerScreenState();
}

class _ServerScreenState extends ConsumerState<ServerScreen> {
  late final _url = TextEditingController(text: ref.read(configProvider).serverUrl ?? '');
  String? _error;
  bool _busy = false;

  Future<void> _submit() async {
    final t = ref.read(tProvider);
    final v = _url.text.trim();
    if (!RegExp(r'^(https?://)?[\w.-]+(:\d+)?(/.*)?$').hasMatch(v)) {
      setState(() => _error = t('mobile.serverInvalid'));
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(sessionProvider.notifier).setServer(v);
    } catch (_) {
      setState(() => _error = t('mobile.serverUnreachable'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    return AuthScaffold(
      title: t('mobile.serverAddress'),
      children: [
        TextField(
          controller: _url,
          keyboardType: TextInputType.url,
          autocorrect: false,
          decoration: InputDecoration(hintText: t('mobile.serverHint'), errorText: _error),
          onSubmitted: (_) => _submit(),
        ),
        const SizedBox(height: 16),
        FilledButton(onPressed: _busy ? null : _submit, child: Text(t('mobile.continue'))),
      ],
    );
  }
}

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});
  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _error;
  bool _busy = false;

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(sessionProvider.notifier).signIn(_email.text, _password.text);
    } catch (e) {
      setState(() => _error = errorText(e, ref.read(tProvider)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final reason = ref.watch(sessionProvider.select((s) => s.logoutReason));
    final server = ref.watch(configProvider).serverUrl ?? '';
    return AuthScaffold(
      title: t('auth.signIn'),
      children: [
        if (reason != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Text(t('auth.loggedOut.$reason', {'default': t('auth.loggedOut.revoked')}), style: TextStyle(color: Theme.of(context).colorScheme.error)),
          ),
        AutofillGroup(
          child: Column(
            children: [
              TextField(
                key: const Key('email'),
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.username],
                decoration: InputDecoration(labelText: t('auth.email')),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('password'),
                controller: _password,
                obscureText: true,
                autofillHints: const [AutofillHints.password],
                decoration: InputDecoration(labelText: t('auth.password')),
                onSubmitted: (_) => _submit(),
              ),
            ],
          ),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
          ),
        const SizedBox(height: 16),
        FilledButton(key: const Key('signIn'), onPressed: _busy ? null : _submit, child: Text(_busy ? t('common.loading') : t('auth.signIn'))),
        TextButton(onPressed: () => context.push('/forgot'), child: Text(t('auth.forgotPassword'))),
        OutlinedButton.icon(onPressed: () => context.push('/invite'), icon: const Icon(LucideIcons.mail, size: 18), label: Text(t('mobile.joinWithInvite'))),
        const SizedBox(height: 8),
        Text(t('auth.inviteOnly'), textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
        TextButton(
          onPressed: () => ref.read(sessionProvider.notifier).changeServer(),
          child: Text('${t('mobile.changeServer')} · ${Uri.tryParse(server)?.host ?? server}', style: Theme.of(context).textTheme.bodySmall),
        ),
      ],
    );
  }
}

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});
  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotState();
}

class _ForgotState extends ConsumerState<ForgotPasswordScreen> {
  final _email = TextEditingController();
  bool _sent = false;
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    return AuthScaffold(
      title: t('auth.resetTitle'),
      children: [
        if (_sent)
          Text(t('auth.resetSent'))
        else ...[
          Text(t('auth.resetIntro')),
          const SizedBox(height: 12),
          TextField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            decoration: InputDecoration(labelText: t('auth.email')),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy
                ? null
                : () async {
                    setState(() => _busy = true);
                    try {
                      await ref.read(sessionProvider.notifier).requestPasswordReset(_email.text);
                      setState(() => _sent = true);
                    } catch (e) {
                      if (context.mounted) showError(context, e, t);
                    } finally {
                      if (mounted) setState(() => _busy = false);
                    }
                  },
            child: Text(t('auth.sendResetLink')),
          ),
        ],
        TextButton(onPressed: () => context.pop(), child: Text(t('auth.backToSignIn'))),
      ],
    );
  }
}

/// Paste the emailed invitation link; create an account (or accept with the current one).
class InviteScreen extends ConsumerStatefulWidget {
  const InviteScreen({super.key, this.initialLink});
  final String? initialLink;
  @override
  ConsumerState<InviteScreen> createState() => _InviteState();
}

class _InviteState extends ConsumerState<InviteScreen> {
  late final _link = TextEditingController(text: widget.initialLink ?? '');
  final _name = TextEditingController();
  final _password = TextEditingController();
  Map<String, dynamic>? _info;
  String? _token;
  String? _error;
  bool _busy = false;

  String? _extractToken(String link) {
    final m = RegExp(r'/invite/([A-Za-z0-9_-]{20,})').firstMatch(link.trim());
    if (m != null) return m.group(1);
    return RegExp(r'^[A-Za-z0-9_-]{20,}$').hasMatch(link.trim()) ? link.trim() : null;
  }

  Future<void> _run(Future<void> Function() fn) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await fn();
    } catch (e) {
      setState(() => _error = errorText(e, ref.read(tProvider)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(tProvider);
    final session = ref.read(sessionProvider.notifier);
    final me = ref.watch(sessionProvider.select((s) => s.me));
    final info = _info;
    return AuthScaffold(
      title: info == null ? t('invite.title') : t('invite.joinOrg', {'org': info['orgName']}),
      children: [
        if (info == null) ...[
          Text(t('mobile.pasteInvite')),
          const SizedBox(height: 12),
          TextField(
            controller: _link,
            maxLines: 2,
            decoration: const InputDecoration(hintText: 'https://…/invite/…'),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy
                ? null
                : () => _run(() async {
                    final token = _extractToken(_link.text);
                    if (token == null) throw Exception(t('mobile.inviteLinkInvalid'));
                    final i = await session.invitationInfo(token);
                    setState(() {
                      _token = token;
                      _info = i;
                    });
                  }),
            child: Text(t('mobile.continue')),
          ),
        ] else ...[
          Text(t('invite.invitedAs', {'email': info['email'], 'role': t('roles.${info['role']}')})),
          const SizedBox(height: 16),
          if (me != null && me.email.toLowerCase() != info['email']?.toString().toLowerCase())
            Container(
              key: const Key('invite-wrong-account'),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: AppColors.of(context).warningSoft, borderRadius: BorderRadius.circular(Radii.lg)),
              child: Text(t('invite.wrongAccount', {'email': me.email}), style: TextStyle(color: AppColors.of(context).warningText)),
            )
          else if (me != null)
            FilledButton(onPressed: _busy ? null : () => _run(() => session.acceptInvite(_token!)), child: Text(t('invite.accept')))
          else if (info['userExists'] == true) ...[
            Text(t('invite.signInToAccept')),
            const SizedBox(height: 12),
            FilledButton(onPressed: () => context.go('/login'), child: Text(t('auth.signIn'))),
          ] else ...[
            TextField(
              controller: _name,
              decoration: InputDecoration(labelText: t('invite.yourName')),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _password,
              obscureText: true,
              decoration: InputDecoration(labelText: t('auth.password'), helperText: t('auth.passwordHint')),
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: _busy ? null : () => _run(() => session.registerWithInvite(_token!, _name.text, _password.text)),
              child: Text(t('invite.createAccount')),
            ),
          ],
        ],
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
          ),
        TextButton(onPressed: () => context.canPop() ? context.pop() : context.go('/login'), child: Text(t('common.back'))),
      ],
    );
  }
}

class NoOrgScreen extends ConsumerWidget {
  const NoOrgScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(tProvider);
    final me = ref.watch(sessionProvider.select((s) => s.me));
    final session = ref.read(sessionProvider.notifier);
    return AuthScaffold(
      title: t('noOrg.title'),
      children: [
        if (me?.memberships.isNotEmpty == true) ...[
          Text(t('noOrg.pick')),
          const SizedBox(height: 8),
          for (final m in me!.memberships)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: OutlinedButton(onPressed: () => session.switchOrg(m.orgId), child: Text(m.name)),
            ),
        ] else
          Text(t('noOrg.none')),
        const SizedBox(height: 8),
        OutlinedButton.icon(onPressed: () => context.push('/invite'), icon: const Icon(LucideIcons.mail, size: 18), label: Text(t('mobile.joinWithInvite'))),
        TextButton(onPressed: session.signOut, child: Text(t('auth.signOut'))),
      ],
    );
  }
}
