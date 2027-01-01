import 'package:material_ui/material_ui.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';

/// A setting with a few values: the row shows the chosen one, and a dialog
/// offers the others. Fits also with large text.
class ChoiceTile<T> extends StatelessWidget {
  /// [choices] maps every value to what it is called.
  const ChoiceTile({
    required this.icon,
    required this.label,
    required this.value,
    required this.choices,
    required this.onChanged,
    super.key,
  });

  /// Only decoration.
  final IconData icon;

  /// The name of the setting.
  final String label;

  /// The chosen value.
  final T value;

  /// Every value with its name.
  final Map<T, String> choices;

  /// Called with another choice.
  final ValueChanged<T> onChanged;

  Future<void> _ask(BuildContext context) async {
    final chosen = await showDialog<T>(
      context: context,
      builder: (context) => SimpleDialog(
        title: Text(label),
        children: [
          for (final MapEntry(:key, value: name) in choices.entries)
            ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: Space.l),
              title: Text(name),
              selected: key == value,
              trailing: key == value ? const Icon(Icons.check) : null,
              onTap: () => Navigator.pop(context, key),
            ),
        ],
      ),
    );
    if (chosen != null) onChanged(chosen);
  }

  @override
  Widget build(BuildContext context) => ListTile(
    leading: Icon(icon),
    title: Text(label),
    subtitle: Text(choices[value] ?? ''),
    onTap: () => _ask(context),
  );
}
