import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/data/repositories/account/account_repository.dart';
import 'package:mobile/data/repositories/registration/registration_repository.dart';
import 'package:mobile/data/repositories/session/session_repository.dart';
import 'package:mobile/domain/models/session.dart';
import 'package:mobile/shared/i18n/locale_controller.dart';
import 'package:mobile/shared/settings/settings_store.dart';
import 'package:mobile/ui/authentication/view_models/forgot_password_view_model.dart';
import 'package:mobile/ui/authentication/view_models/new_password_view_model.dart';
import 'package:mobile/ui/authentication/view_models/second_step_view_model.dart';
import 'package:mobile/ui/authentication/view_models/sign_in_view_model.dart';
import 'package:mobile/ui/authentication/view_models/splash_view_model.dart';
import 'package:mobile/ui/authentication/view_models/temporary_password_view_model.dart';
import 'package:mobile/ui/organization_chooser/view_models/organization_chooser_view_model.dart';
import 'package:mobile/ui/registration/view_models/invitation_link_view_model.dart';
import 'package:mobile/ui/registration/view_models/invitation_view_model.dart';
import 'package:mobile/ui/registration/view_models/sign_up_view_model.dart';
import 'package:mobile/ui/settings/view_models/account_view_model.dart';
import 'package:mobile/ui/settings/view_models/logins_view_model.dart';
import 'package:mobile/ui/settings/view_models/settings_view_model.dart';

import '../../testing/app.dart';
import '../../testing/fakes/account_repository_fake.dart';
import '../../testing/fakes/me.dart';
import '../../testing/fakes/registration_repository_fake.dart';
import '../../testing/fakes/session_repository_fake.dart';

void main() {
  late SessionRepositoryFake session;
  late AccountRepositoryFake account;
  late RegistrationRepositoryFake registration;

  Future<ProviderContainer> container([Session? state]) async {
    session = SessionRepositoryFake(state ?? SignedIn(testMe()));
    account = AccountRepositoryFake();
    registration = RegistrationRepositoryFake();
    final container = ProviderContainer(
      retry: (_, _) => null,
      overrides: [
        settingsStoreProvider.overrideWithValue(await testSettings()),
        phoneLocalesProvider.overrideWithValue(const []),
        sessionRepositoryProvider.overrideWithValue(session),
        accountRepositoryProvider.overrideWithValue(account),
        registrationRepositoryProvider.overrideWithValue(registration),
      ],
    );
    addTearDown(container.dispose);
    return container;
  }

  /// Keeps an auto-disposed provider alive for the test.
  void keep(
    ProviderContainer container,
    ProviderListenable<Object?> provider,
  ) => container.listen(provider, (_, _) {});

  test('sign-in says when the login was ended from outside', () async {
    final c = await container(const SignedOut(ended: true));
    expect(c.read(signInViewModelProvider), isTrue);

    await c.read(signInViewModelProvider.notifier).signIn('a@b.c', 'pw');
    session.emit(SignedIn(testMe()));

    expect(c.read(signInViewModelProvider), isFalse);
    expect(session.calls, ['signIn a@b.c pw']);
  });

  test('the second step takes either kind of code', () async {
    final c = await container(const SecondStepNeeded());
    keep(c, secondStepViewModelProvider);
    final model = c.read(secondStepViewModelProvider.notifier);

    await model.verify('123456');
    model.toggleRecovery();
    await model.verify('abc');
    await model.cancel();

    expect(session.calls, [
      'verify 123456 totp',
      'verify abc recovery',
      'signOut',
    ]);
  });

  test('passwords are asked for, set and replaced', () async {
    final c = await container();
    keep(c, forgotPasswordViewModelProvider);
    keep(c, newPasswordViewModelProvider);
    keep(c, temporaryPasswordViewModelProvider);

    await c.read(forgotPasswordViewModelProvider.notifier).send('a@b.c');
    await c.read(newPasswordViewModelProvider.notifier).save('tok', 'pw');
    final temporary = c.read(temporaryPasswordViewModelProvider.notifier);
    await temporary.replace('old', 'new');
    await temporary.signOut();

    expect(c.read(forgotPasswordViewModelProvider), isTrue);
    expect(c.read(newPasswordViewModelProvider), isTrue);
    expect(registration.calls, ['forgot a@b.c', 'reset tok']);
    expect(session.calls, ['replace old new', 'signOut']);
  });

  test('the start can be tried again', () async {
    final c = await container(const SessionFailed(noConnection: true));
    final model = c.read(splashViewModelProvider.notifier);

    await model.retry();
    await model.signOut();

    expect(session.calls, ['restore', 'signOut']);
  });

  test('sign-up uses the invited address and the language', () async {
    final c = await container(const SignedOut());
    final provider = signUpViewModelProvider('tok');
    keep(c, provider);
    await c.read(provider.future);

    await c.read(provider.notifier).signUp('Sara', 'a@b.c', 'pw');

    expect(c.read(provider).requireValue.isDone, isTrue);
    expect(registration.calls.last, 'signUp Sara a@b.c en tok');
  });

  test('an invitation can be registered, accepted or left', () async {
    final c = await container(const SignedOut());
    final provider = invitationViewModelProvider('abc');
    keep(c, provider);
    await c.read(provider.future);
    final model = c.read(provider.notifier);

    keep(c, signedInEmailProvider);
    expect(c.read(signedInEmailProvider), isNull);
    model.signInFirst();
    expect(registration.pendingInvitation, 'abc');
    await model.register('Sara', 'pw');
    await model.accept();
    expect(registration.pendingInvitation, isNull);
    session.emit(SignedIn(testMe()));
    await pumpEventQueue();
    expect(c.read(signedInEmailProvider), 'sara@example.com');
    await model.signOut();

    expect(session.calls, ['signIn sara@example.com pw', 'restore', 'signOut']);
  });

  test('a pasted link leads to its screen', () async {
    final c = await container();
    keep(c, invitationLinkViewModelProvider);
    final model = c.read(invitationLinkViewModelProvider.notifier);

    expect(
      model.routeOf('https://x.example.com/invite/abcdefghijklmnopqrst'),
      '/invite/abcdefghijklmnopqrst',
    );
  });

  test('the chooser chooses, refreshes and leaves', () async {
    final c = await container(
      SignedIn(testMe(organizations: 2, isChosen: false)),
    );
    keep(c, organizationChooserViewModelProvider);
    final model = c.read(organizationChooserViewModelProvider.notifier);

    expect(c.read(organizationChooserViewModelProvider)!.canSwitch, isTrue);
    await model.choose('org-2');
    await model.refresh();
    await model.signOut();

    expect(session.calls, ['choose org-2', 'restore', 'signOut']);
  });

  test('the language is kept and told to the API', () async {
    final c = await container();
    final model = c.read(settingsViewModelProvider.notifier);

    await model.chooseLanguage('ar');
    await model.signOut();

    expect(c.read(localeProvider).languageCode, 'ar');
    expect(account.calls, ['language ar']);
    expect(session.calls, ['signOut']);
  });

  test('the account saves only what changed', () async {
    final c = await container();
    keep(c, accountViewModelProvider);
    await c.read(accountViewModelProvider.future);
    final model = c.read(accountViewModelProvider.notifier);

    await model.save('Sara', 'Hello');
    await model.save('Sara B', 'Hi');

    expect(account.calls, ['profile', 'describe Hi', 'rename Sara B']);
    expect(session.calls, ['restore']);
    expect(c.read(accountViewModelProvider).requireValue.name, 'Sara B');
  });

  test('this device comes first, and logins can be ended', () async {
    final c = await container();
    keep(c, loginsViewModelProvider);

    final logins = await c.read(loginsViewModelProvider.future);
    await c.read(loginsViewModelProvider.notifier).end('other');
    await c.read(loginsViewModelProvider.notifier).endOthers();

    expect(logins.first.id, 'this');
    expect(account.calls, containsAll(['end other', 'endOthers']));
  });
}
