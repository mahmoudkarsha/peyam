part of 'app_form.dart';

/// What an [AppFormField] gives to the input that it draws.
typedef FieldLinks<T> = ({
  T? value,
  String? errorText,
  FocusNode focusNode,
  void Function(T? value) change,
  void Function() submitForm,
});

/// One input of an [AppForm], of any kind. For text, use `AppTextField`.
///
/// It is checked when the user leaves it, and from then on with every change.
class AppFormField<T extends Object> extends StatefulWidget {
  /// [name] is the API's name of the field, such as `items[0].quantity`, so its
  /// errors find the way here.
  const AppFormField({
    required this.name,
    required this.onChanged,
    required this.builder,
    this.initialValue,
    this.isRequired = true,
    this.checks = const [],
    super.key,
  });

  /// The API's name of the field.
  final String name;

  /// What is in the field at first; null when it is empty.
  final T? initialValue;

  /// Called with every change; null when the user emptied the field.
  final ValueChanged<T?> onChanged;

  /// Whether the field may not stay empty.
  final bool isRequired;

  /// What else must be true. The first that complains is shown.
  final List<FieldCheck<T>> checks;

  /// Draws the input.
  final Widget Function(BuildContext context, FieldLinks<T> field) builder;

  @override
  State<AppFormField<T>> createState() => _AppFormFieldState<T>();
}

class _AppFormFieldState<T extends Object> extends State<AppFormField<T>> {
  final _field = GlobalKey<FormFieldState<T>>();
  final _focusNode = FocusNode();
  late final AppFormState _form = _FormScope.of(context);
  late T? _saved = widget.initialValue;
  var _wasLeft = false;

  FormFieldState<T> get _state => _field.currentState!;
  bool get isChanged => _state.value != _saved;
  bool get hasError => _state.hasError;
  double get top =>
      (context.findRenderObject()! as RenderBox).localToGlobal(Offset.zero).dy;

  void markAsSaved() => _saved = _state.value;

  void recheck() {
    if (_wasLeft || hasError) _state.validate();
  }

  void goThere() {
    _focusNode.requestFocus();
    unawaited(Scrollable.ensureVisible(context, alignment: 0.2));
  }

  String? _check(T? value) {
    final l10n = AppLocalizations.of(context);
    if (_form._apiErrors[widget.name] case final error?) return error;
    if (value == null && widget.isRequired) return l10n.fieldErrorRequired;
    return widget.checks
        .map((check) => check(value, l10n))
        .nonNulls
        .firstOrNull;
  }

  void _change(T? value) {
    _form._apiErrors.remove(widget.name); // it was about the old value
    widget.onChanged(value);
    _state.didChange(value);
  }

  @override
  void initState() {
    super.initState();
    _form._fields.add(this);
    _focusNode.addListener(() {
      if (_focusNode.hasFocus) return;
      _wasLeft = true;
      _state.validate();
    });
  }

  @override
  void dispose() {
    _form._fields.remove(this);
    _focusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FormField<T>(
    key: _field,
    initialValue: widget.initialValue,
    validator: _check,
    builder: (field) => widget.builder(context, (
      value: field.value,
      errorText: field.errorText,
      focusNode: _focusNode,
      change: _change,
      submitForm: _form.submit,
    )),
  );
}
