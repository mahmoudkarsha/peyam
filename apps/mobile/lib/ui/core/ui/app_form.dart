import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:mobile/l10n/generated/app_localizations.dart';
import 'package:mobile/shared/errors/api_error.dart';
import 'package:mobile/shared/errors/generated/error_code.dart';
import 'package:mobile/shared/http/idempotency_key.dart';
import 'package:mobile/ui/core/themes/app_sizes.dart';

import 'error_box.dart';
import 'error_texts.dart';
import 'field_checks.dart';
import 'leave_warning.dart';

part 'app_form_field.dart';

/// A whole form: its fields, the error that belongs to no field, and the
/// button.
///
/// It checks the fields, saves once, shows what the API refuses, and asks
/// before input is lost.
class AppForm extends StatefulWidget {
  /// Every input in [fields] is an [AppFormField], or made of one, such as
  /// `AppTextField`.
  const AppForm({
    required this.fields,
    required this.submitLabel,
    required this.onSubmit,
    this.fieldOfCode = const {},
    this.staysOpen = false,
    this.footer = const [],
    super.key,
  });

  /// The inputs, from top to bottom.
  final List<Widget> fields;

  /// What the button does: "Create order", not "Submit".
  final String submitLabel;

  /// Saves the values and opens the next screen. The form stays locked until it
  /// is done.
  ///
  /// The key goes into the `Idempotency-Key` of a call that creates something
  /// ([IdempotencyKey]).
  final Future<void> Function(String idempotencyKey) onSubmit;

  /// Business errors that belong to one field: `{ErrorCode.emailAlreadyUsed:
  /// 'email'}`.
  final Map<ErrorCode, String> fieldOfCode;

  /// What stands below the button, such as links.
  final List<Widget> footer;

  /// The form is still there after saving, such as settings. Otherwise the
  /// button stays locked until the next screen opens.
  final bool staysOpen;

  @override
  State<AppForm> createState() => AppFormState();
}

/// Lets a field send the form: `AppForm.of(context)`.
class AppFormState extends State<AppForm> {
  final _form = GlobalKey<FormState>();
  final _fields = <_AppFormFieldState<Object>>[];
  final _apiErrors = <String, String>{};
  final _key = IdempotencyKey();
  String? _error;
  var _isSaving = false;
  var _isSaved = false;

  /// Also after saving: until the next screen is there, a second tap would save
  /// twice.
  bool get _isLocked => _isSaving || _isSaved;

  bool get _hasUnsavedInput =>
      !_isLocked && _fields.any((field) => field.isChanged);

  /// Checks everything and saves. Does nothing while the form is locked.
  Future<void> submit() async {
    if (_isLocked) return;
    final l10n = AppLocalizations.of(context);
    FocusScope.of(context).unfocus();
    _apiErrors.clear();
    setState(() => _error = null);
    if (!_showErrors()) return;

    setState(() => _isSaving = true);
    try {
      await _key.use(widget.onSubmit);
      if (!mounted) return;
      _isSaved = !widget.staysOpen;
      for (final field in _fields) {
        field.markAsSaved();
      }
    } on ApiError catch (error) {
      if (mounted) _showApiError(l10n, error);
    } catch (_) {
      // A mistake in our own code: tell the user, and let the error tracker see
      // it.
      _error = l10n.errorInternalError;
      rethrow;
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  /// Puts the error on the fields it names, and above the button for the rest.
  void _showApiError(AppLocalizations l10n, ApiError error) {
    final names = {for (final field in _fields) field.widget.name};
    final field = widget.fieldOfCode[error.code];
    _apiErrors.addAll({
      for (final problem in error.fields)
        problem.field: fieldErrorText(l10n, problem.code),
      ?field: errorText(l10n, error),
    });
    // Something is wrong that the user can't see in a field, so it has to be
    // said elsewhere.
    if (_apiErrors.isEmpty || !names.containsAll(_apiErrors.keys)) {
      _error = errorText(l10n, error);
    }
    _showErrors();
  }

  /// Shows what is wrong in every field and goes to the first one. Returns
  /// whether all is well.
  bool _showErrors() {
    if (_form.currentState!.validate()) return true;
    final wrong = _fields.where((field) => field.hasError).toList()
      ..sort((a, b) => a.top.compareTo(b.top));
    wrong.firstOrNull?.goThere();
    return false;
  }

  void _afterChange() {
    for (final field in _fields) {
      field.recheck(); // a check may look at two fields
    }
    setState(() {}); // LeaveWarning
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return LeaveWarning(
      when: _hasUnsavedInput,
      child: AutofillGroup(
        child: Form(
          key: _form,
          onChanged: _afterChange,
          // Not a ListView: it throws away the fields that aren't on the
          // screen, with what was typed.
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Space.m),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            child: Align(
              alignment: AlignmentDirectional.topStart,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: Sizes.formWidth),
                child: _FormScope(
                  form: this,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: Space.m,
                    children: [
                      ...widget.fields,
                      if (_error case final error?) ErrorBox(error),
                      FilledButton(
                        onPressed: _isLocked ? null : submit,
                        child: Text(
                          _isLocked ? l10n.formSaving : widget.submitLabel,
                        ),
                      ),
                      ...widget.footer,
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _FormScope extends InheritedWidget {
  const _FormScope({required this.form, required super.child});

  final AppFormState form;

  static AppFormState of(BuildContext context) =>
      context.getInheritedWidgetOfExactType<_FormScope>()!.form;

  @override
  bool updateShouldNotify(_FormScope oldWidget) => false;
}
