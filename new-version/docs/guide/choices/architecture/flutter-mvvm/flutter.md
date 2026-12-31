# Flutter MVVM Architecture: Flutter

Part of [Flutter MVVM architecture](index.md). Applies with the stack-wide rules in
[choices/stack/flutter](../../stack/flutter/index.md).

Flutter's guide wires everything with `ChangeNotifier` and the `provider` package. Our Flutter
stack uses Riverpod, so the same roles are built with Riverpod.

## FLUTTER-MVVM-01 View models are Riverpod notifiers

- **FLUTTER-MVVM-01a** A view model is an `AsyncNotifier` (or `Notifier`), declared with its
  provider in `<feature>_view_model.dart`. Its state is the screen's state.
- **FLUTTER-MVVM-01b** User actions are public methods (`deleteBooking(id)`). They set loading,
  call the repository or use case, and set data or error. The view renders the `AsyncValue` and
  shows errors by `code` (DES-ERR-08). An action that a form starts is different: it throws, and the form shows the error
  ([FLUTTER-FORM-04e](../../stack/flutter/forms.md)).
- **FLUTTER-MVVM-01c** A view model reads repositories with `ref.watch` or `ref.read` of their
  providers, never by constructing them.

```dart
@riverpod
class HomeViewModel extends _$HomeViewModel {
  @override
  Future<List<Booking>> build() => ref.watch(bookingRepositoryProvider).getBookings();

  Future<void> deleteBooking(String id) async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(() async {
      final repository = ref.read(bookingRepositoryProvider);
      await repository.delete(id);
      return repository.getBookings();
    });
  }
}
```

## FLUTTER-MVVM-02 Repositories and environments

- **FLUTTER-MVVM-02a** The repository's provider is declared in the interface file and typed as
  the interface. It returns the remote implementation.
- **FLUTTER-MVVM-02b** `main_development.dart` overrides repository providers with the local
  implementations in its `ProviderScope(overrides: […])`. Tests do the same with fakes.
- **FLUTTER-MVVM-02c** Services have providers in their own files. Repositories receive services
  through their constructor, from the provider (DES-PRIN-13).

## FLUTTER-MVVM-03 Tests

Tests mirror `lib/` under `test/` (FLUTTER-STR-08). Fakes for repositories and services live in
`testing/fakes/`, as in Flutter's guide, so widget tests and view model tests share them.

## FLUTTER-MVVM-04 Enforcement

Every app copies
[templates/flutter/flutter_mvvm_architecture_test.dart](templates/flutter/flutter_mvvm_architecture_test.dart)
to `test/architecture_test.dart`. It runs with the normal tests and fails when:

- a view imports a service, a repository, or another feature's view model;
- a view model imports widgets or another feature;
- a repository imports another repository;
- a service imports a repository;
- a domain model imports an API model, Flutter, Riverpod or an HTTP package;
- `ui/core/` imports a feature;
- code outside the entry points, `config/` and `routing/` imports the wiring.

`guide check` knows from `project.yml` that the features are in `lib/ui/`, so each `ui/<feature>/`
needs its README (`ui/core/` is skipped).

Tested with Dart 3.13 on a sample package. A valid app passes, and 9 kinds of violation are
reported. With Flutter 3.47, the sample app of the [Flutter pages](../../stack/flutter/index.md) passes in this architecture's folders, and `package:material_ui` in a
view model or domain model is reported.
