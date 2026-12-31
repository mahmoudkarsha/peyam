import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:shop/l10n/app_localizations.dart';

/// Searches while the user types, without a request for every letter.
class SearchField extends StatefulWidget {
  /// [value] is the search that is on now, so clearing the filters also empties
  /// the field.
  const SearchField({
    required this.label,
    required this.value,
    required this.onSearch,
    super.key,
  });

  /// What is searched: "Search orders".
  final String label;

  /// The search that is on.
  final String value;

  /// Called when the user stops typing for a moment.
  final ValueChanged<String> onSearch;

  @override
  State<SearchField> createState() => _SearchFieldState();
}

class _SearchFieldState extends State<SearchField> {
  static const _wait = Duration(milliseconds: 300);

  late final _text = TextEditingController(text: widget.value);
  late String _sent = widget.value;
  Timer? _timer;

  void _type(String text) {
    _timer?.cancel();
    _timer = Timer(_wait, () => _send(text));
    setState(() {}); // shows or hides the button that clears it
  }

  void _send(String text) {
    _timer?.cancel();
    final search = text.trim();
    if (search == _sent) return;
    _sent = search;
    widget.onSearch(search);
  }

  void _clear() {
    setState(_text.clear);
    _send('');
  }

  @override
  void didUpdateWidget(SearchField oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.value == _sent) return;
    // Not what we sent: the user cleared the filters somewhere else.
    _timer?.cancel();
    _sent = widget.value;
    _text.text = widget.value;
  }

  @override
  void dispose() {
    _timer?.cancel();
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TextField(
    controller: _text,
    onChanged: _type,
    onSubmitted: _send,
    textInputAction: TextInputAction.search,
    autocorrect: false,
    decoration: InputDecoration(
      labelText: widget.label,
      prefixIcon: const Icon(Icons.search),
      suffixIcon: _text.text.isEmpty
          ? null
          : IconButton(
              onPressed: _clear,
              tooltip: AppLocalizations.of(context).listClearSearch,
              icon: const Icon(Icons.clear),
            ),
    ),
  );
}
