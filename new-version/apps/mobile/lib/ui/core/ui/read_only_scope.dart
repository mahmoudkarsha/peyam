import 'package:flutter/widgets.dart';
import 'package:mobile/domain/models/organization_state.dart';

/// Tells every screen what the plan of the organization means just now. The
/// app's wiring provides it, so that no feature asks for it itself.
class ReadOnlyScope extends InheritedWidget {
  /// Around the whole app.
  const ReadOnlyScope({required this.state, required super.child, super.key});

  /// The state now.
  final OrganizationState state;

  /// The state; nothing to say without a scope.
  static OrganizationState stateOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ReadOnlyScope>()?.state ??
      const OrganizationState();

  /// Whether nothing can be changed or sent.
  static bool of(BuildContext context) => stateOf(context).isReadOnly;

  @override
  bool updateShouldNotify(ReadOnlyScope oldWidget) => state != oldWidget.state;
}
