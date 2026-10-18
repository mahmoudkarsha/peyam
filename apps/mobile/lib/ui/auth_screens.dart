import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/i18n.dart';
import '../state/session.dart';
import 'common.dart';

/// Shared layout: logo, title, form card, language chips.
class AuthScaffold extends ConsumerWidget {
  const AuthScaffold({super.key, required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final code = ref.watch(sessionProvider.select((s) => s.translations?.code ?? 'ku'));
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 424),
              child: Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
                  boxShadow: const [BoxShadow(color: Color(0x14101828), blurRadius: 12, offset: Offset(0, 4))],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        ClipRRect(borderRadius: BorderRadius.circular(10), child: Image.asset('assets/icon.png', width: 40, height: 40)),
                        const SizedBox(width: 10),
                        const SizedBox(width: 2),
                        Text('Messenger', style: Theme.of(context).textTheme.titleLarge),
                      ],
                    ),
                    const SizedBox(height: 24),
                    Text(title, style: Theme.of(context).textTheme.headlineSmall),
                    const SizedBox(height: 24),
                    ...children,
                    const SizedBox(height: 24),
                    Wrap(
                      alignment: WrapAlignment.center,
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final l in supportedLocales)
                          ChoiceChip(label: Text(l.label), selected: code == l.code, onSelected: (_) => ref.read(sessionProvider.notifier).setLocale(l.code)),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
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
        OutlinedButton.icon(onPressed: () => context.push('/invite'), icon: const Icon(Icons.mail_outline), label: Text(t('mobile.joinWithInvite'))),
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
          if (me != null)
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
        OutlinedButton.icon(onPressed: () => context.push('/invite'), icon: const Icon(Icons.mail_outline), label: Text(t('mobile.joinWithInvite'))),
        TextButton(onPressed: session.signOut, child: Text(t('auth.signOut'))),
      ],
    );
  }
}
