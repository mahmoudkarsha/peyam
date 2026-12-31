// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get formSaving => 'جارٍ التحميل…';

  @override
  String get screenLoading => 'جارٍ التحميل…';

  @override
  String get signInTitle => 'تسجيل الدخول';

  @override
  String get signInButton => 'تسجيل الدخول';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get signOutConfirm => 'تسجيل الخروج من هذا الجهاز؟';

  @override
  String get emailLabel => 'البريد الإلكتروني';

  @override
  String get passwordLabel => 'كلمة المرور';

  @override
  String get forgotPassword => 'هل نسيت كلمة المرور؟';

  @override
  String get inviteOnly => 'تُنشأ الحسابات بدعوة من مؤسستك.';

  @override
  String get forgotTitle => 'إعادة تعيين كلمة المرور';

  @override
  String get forgotIntro =>
      'أدخل بريدك الإلكتروني وسنرسل إليك رابطًا لاختيار كلمة مرور جديدة.';

  @override
  String get forgotSent =>
      'إذا كان هناك حساب مرتبط بهذا البريد الإلكتروني، فسيصلك رابط إعادة التعيين قريبًا.';

  @override
  String get forgotButton => 'إرسال رابط إعادة التعيين';

  @override
  String get backToSignIn => 'العودة إلى تسجيل الدخول';

  @override
  String get newPasswordTitle => 'اختر كلمة مرور';

  @override
  String get newPasswordLabel => 'كلمة المرور الجديدة';

  @override
  String get confirmPasswordLabel => 'تأكيد كلمة المرور';

  @override
  String get passwordsDontMatch => 'كلمتا المرور غير متطابقتين.';

  @override
  String get savePassword => 'حفظ كلمة المرور';

  @override
  String get linkInvalid => 'هذا الرابط غير صالح أو انتهت صلاحيته.';

  @override
  String get sessionEnded => 'انتهت جلستك. يرجى تسجيل الدخول مرة أخرى.';

  @override
  String get inviteTitle => 'دعوة';

  @override
  String inviteJoin(String org) {
    return 'الانضمام إلى $org';
  }

  @override
  String get inviteAccept => 'قبول الدعوة';

  @override
  String get inviteCreate => 'إنشاء حساب والانضمام';

  @override
  String get yourName => 'اسمك';

  @override
  String get inviteSignIn => 'لديك حساب بالفعل. سجّل الدخول لقبول الدعوة.';

  @override
  String get haveInviteLink => 'الانضمام برابط دعوة';

  @override
  String get pasteInvite => 'الصق رابط الدعوة من بريدك الإلكتروني';

  @override
  String get errorInviteLinkInvalid => 'هذا لا يبدو رابط دعوة.';

  @override
  String get continueButton => 'متابعة';

  @override
  String get noOrganizationTitle => 'لا توجد مؤسسة';

  @override
  String get chooseOrganization => 'اختر مؤسسة للمتابعة:';

  @override
  String get noOrganization =>
      'لست عضوًا في أي مؤسسة بعد. اطلب دعوة من المشرف.';

  @override
  String get navChats => 'المحادثات';

  @override
  String get navContacts => 'جهات الاتصال';

  @override
  String get navCalls => 'مكالمة';

  @override
  String get navSettings => 'الإعدادات';

  @override
  String get chatsEmpty => 'لا توجد محادثات بعد. أضف جهة اتصال لبدء الدردشة.';

  @override
  String get contactsEmpty => 'لا توجد جهات اتصال بعد.';

  @override
  String get nameLabel => 'الاسم المعروض';

  @override
  String get bioLabel => 'نبذة';

  @override
  String get profileSaved => 'تم حفظ الملف الشخصي';

  @override
  String get languageLabel => 'اللغة';

  @override
  String get themeLabel => 'المظهر';

  @override
  String get themeSystem => 'النظام';

  @override
  String get themeLight => 'فاتح';

  @override
  String get themeDark => 'داكن';

  @override
  String get roleOwner => 'مالك';

  @override
  String get roleAdmin => 'مشرف';

  @override
  String get roleMember => 'عضو';

  @override
  String get saveButton => 'حفظ';

  @override
  String get screenTryAgain => 'إعادة المحاولة';

  @override
  String get formStay => 'إلغاء';

  @override
  String get formLeave => 'تجاهل';

  @override
  String get errorNoConnection => 'خطأ في الشبكة. تحقق من اتصالك.';

  @override
  String get errorRateLimited => 'طلبات كثيرة جدًا. يرجى التمهل قليلًا.';

  @override
  String get errorInternalError => 'حدث خطأ ما. يرجى المحاولة مرة أخرى.';

  @override
  String get errorForbidden => 'غير مسموح لك بالقيام بذلك.';

  @override
  String get errorInvalidEmailOrPassword =>
      'البريد الإلكتروني أو كلمة المرور غير صحيحة.';

  @override
  String get errorInviteNotFound => 'رابط الدعوة هذا غير صالح.';

  @override
  String get errorInviteInvalid =>
      'انتهت صلاحية هذه الدعوة أو تم استخدامها بالفعل.';

  @override
  String get errorInviteEmailMismatch =>
      'هذه الدعوة مخصّصة لعنوان بريد إلكتروني مختلف.';

  @override
  String get errorAccountExists =>
      'يوجد حساب بهذا البريد الإلكتروني. سجّل الدخول لقبول الدعوة.';

  @override
  String get errorOrganizationSuspended => 'مؤسستك معلّقة.';

  @override
  String get errorFileTooLarge => 'الملف كبير جدًا.';

  @override
  String get errorFileTypeNotSupported => 'نوع الملف هذا غير مسموح به.';

  @override
  String get errorMemberHandleTaken => 'هذا المعرّف مستخدم بالفعل.';

  @override
  String get errorConversationReadOnly => 'يمكن لمشرفي القناة فقط النشر هنا.';

  @override
  String get errorCallDisabled => 'المكالمات معطّلة في مؤسستك.';

  @override
  String get errorCallVideoDisabled => 'مكالمات الفيديو معطّلة في مؤسستك.';

  @override
  String get errorCallBusy => 'المستخدم مشغول.';

  @override
  String get errorCallAlreadyJoined => 'أنت في مكالمة بالفعل.';

  @override
  String get errorCallNotSupported => 'المكالمات غير متاحة في القنوات.';

  @override
  String get errorCallInProgress => 'توجد مكالمة جارية في هذه المحادثة.';

  @override
  String get errorMediaServerUnavailable =>
      'المكالمات الجماعية غير متاحة على هذا الخادم.';

  @override
  String get errorCallFull => 'هذه المكالمة ممتلئة.';

  @override
  String get errorRecordingUnavailable =>
      'تسجيل المكالمات غير متاح على هذا الخادم.';

  @override
  String get errorCallScreenSharingDisabled =>
      'مشاركة الشاشة معطّلة في مؤسستك.';

  @override
  String get errorCallGroupDisabled => 'المكالمات الجماعية معطّلة في مؤسستك.';

  @override
  String get errorCallNotFound => 'انتهت هذه المكالمة بالفعل.';

  @override
  String get errorCallRemoved => 'تمت إزالتك من هذه المكالمة.';

  @override
  String get errorCallNotJoined => 'انضم إلى المكالمة أولاً.';

  @override
  String formOptional(String label) {
    return '$label (اختياري)';
  }

  @override
  String get formLeaveTitle => 'هل تغادر دون حفظ؟';

  @override
  String get formLeaveText => 'سيضيع ما كتبته.';

  @override
  String get screenLoadFailed => 'تعذّر التحميل.';

  @override
  String get screenNotFound => 'هذا غير موجود أو لم يعد موجودًا.';

  @override
  String get fieldErrorRequired => 'املأ هذا الحقل';

  @override
  String get fieldErrorWrongFormat => 'هذا لا يبدو صحيحًا';

  @override
  String get fieldErrorTooShort => 'هذا قصير جدًا';

  @override
  String get fieldErrorTooLong => 'هذا طويل جدًا';

  @override
  String get fieldErrorTooSmall => 'هذه القيمة صغيرة جدًا';

  @override
  String get fieldErrorTooLarge => 'هذه القيمة كبيرة جدًا';

  @override
  String get fieldErrorNotAllowed => 'اختر إحدى القيم';

  @override
  String get fieldErrorUnknownField => 'لا يمكن حفظ هذا';

  @override
  String get errorValidationFailed =>
      'بعض القيم غير صحيحة. تحقق منها وحاول مرة أخرى.';

  @override
  String get errorUnauthenticated => 'سجّل الدخول من جديد للمتابعة.';

  @override
  String get errorNotFound => 'هذا غير موجود أو لم يعد موجودًا.';

  @override
  String get errorConcurrentChange =>
      'غيّر شخص آخر هذا في الأثناء. أعد التحميل.';

  @override
  String get errorOverloaded => 'نحن مشغولون جدًا الآن. حاول بعد قليل.';

  @override
  String get errorNoOrganization => 'اختر مؤسسة.';

  @override
  String get errorPasswordChangeRequired => 'اختر أولًا كلمة مرور خاصة بك.';

  @override
  String get errorLoginDisabled => 'تسجيل الدخول متوقف حاليًا.';

  @override
  String get errorRequestTooLarge => 'هذا كثير دفعة واحدة. أرسل أقل.';

  @override
  String get errorPlanLimitReached => 'خطة مؤسستك لا تتسع لهذا.';

  @override
  String get errorMemberNotFound => 'لا يوجد شخص كهذا في هذه المؤسسة.';

  @override
  String get errorMemberExists => 'هذا الشخص موجود في المؤسسة بالفعل.';

  @override
  String get errorMemberIsSelf =>
      'لا يمكنك إزالة نفسك. غادر المؤسسة بدلًا من ذلك.';

  @override
  String get errorOrganizationLastOwner =>
      'تحتاج المؤسسة إلى مالك. اجعل شخصًا آخر مالكًا أولًا.';

  @override
  String get errorOrganizationUploadLimitTooHigh =>
      'الخادم لا يقبل ملفات بهذا الحجم.';

  @override
  String get errorConversationNotFound => 'هذه المحادثة غير موجودة.';

  @override
  String get errorConversationIsDirect => 'هذا غير ممكن في محادثة مباشرة.';

  @override
  String get errorConversationWithSelf => 'اختر شخصًا آخر.';

  @override
  String get errorConversationMemberNotFound => 'هذا الشخص ليس في المحادثة.';

  @override
  String get errorConversationLastAdmin =>
      'تحتاج المجموعة إلى مشرف. اجعل شخصًا آخر مشرفًا أولًا.';

  @override
  String get errorMessageNotFound => 'هذه الرسالة لم تعد موجودة.';

  @override
  String get errorMessageNotEditable => 'لا يمكن تعديل هذه الرسالة.';

  @override
  String get errorMessageClientIdTaken =>
      'تعذّر إرسال الرسالة. أرسلها مرة أخرى.';

  @override
  String get errorMessageQuoteNotFound =>
      'الرسالة التي ترد عليها لم تعد موجودة.';

  @override
  String get errorChangesCursorExpired => 'يجب تحميل محادثاتك من جديد.';

  @override
  String get errorFileNotFound => 'هذا الملف غير موجود.';

  @override
  String get errorFilePendingLimitReached =>
      'ملفات كثيرة قيد الفحص. انتظر قليلًا.';

  @override
  String get errorFileNotReady => 'الملف غير جاهز بعد.';

  @override
  String get errorFileNotUsable => 'لا يمكن استخدام هذا الملف هنا.';

  @override
  String get errorFileNotViewable => 'لا يمكن عرض هذا الملف. نزّله.';

  @override
  String get errorFileInUse => 'الملف قيد الاستخدام.';

  @override
  String get errorPushSubscriptionNotFound => 'اشتراك الإشعارات أُزيل بالفعل.';

  @override
  String get errorPushDeviceNotFound => 'هذا الجهاز أُزيل بالفعل.';

  @override
  String get errorLiveTicketInvalid => 'تعذّر فتح الاتصال. حاول مرة أخرى.';

  @override
  String get errorLiveOriginNotAllowed => 'لا يُسمح لهذا الموقع بالاتصال.';

  @override
  String get errorLiveConnectionLimitReached =>
      'التطبيق مفتوح في أماكن كثيرة. أغلقه في مكان آخر.';

  @override
  String get errorCallIsDirect => 'هذا غير ممكن في هذه المكالمة.';

  @override
  String get errorCallNeedsMediaServer => 'ابدأ المكالمة من جديد.';

  @override
  String get errorCallNotRinging => 'لم تعد المكالمة ترن.';

  @override
  String get errorCallParticipantNotFound => 'هذا الشخص ليس في المكالمة.';

  @override
  String get errorCallParticipantIsSelf =>
      'لا يمكنك إزالة نفسك. أنهِ المكالمة بدلًا من ذلك.';

  @override
  String get errorMediaServerSignatureInvalid =>
      'المكالمات غير مُعدّة بشكل صحيح. اسأل الدعم.';

  @override
  String get errorMediaServerEventMismatch =>
      'المكالمات غير مُعدّة بشكل صحيح. اسأل الدعم.';

  @override
  String get errorRecordingSpaceFull =>
      'يجب تسجيل هذه المكالمة ولا توجد مساحة. اسأل الدعم.';

  @override
  String get errorRecordingNotFound => 'هذا التسجيل غير موجود.';

  @override
  String get errorRecordingNotReady => 'التسجيل غير جاهز بعد.';

  @override
  String get errorEmailNotVerified =>
      'أكّد عنوان بريدك أولًا. ابحث عن رسالتنا.';

  @override
  String get errorBanned => 'تم تعليق حسابك.';

  @override
  String get errorInvalidCode => 'هذا الرمز خاطئ.';

  @override
  String get errorTooManyCodes => 'محاولات كثيرة. سجّل الدخول من جديد.';

  @override
  String get errorAccountLocked => 'رموز خاطئة كثيرة. حسابك مقفل لبعض الوقت.';

  @override
  String get errorSecondStepExpired =>
      'استغرق الأمر وقتًا طويلًا. سجّل الدخول من جديد.';

  @override
  String get errorInvalidPassword => 'كلمة المرور الحالية خاطئة.';

  @override
  String get errorSamePassword => 'اختر كلمة مرور جديدة غير القديمة.';

  @override
  String get errorPasswordTooShort => 'استخدم 12 حرفًا على الأقل.';

  @override
  String get errorRegistrationDisabled => 'لا يمكن لأحد التسجيل حاليًا.';

  @override
  String get errorSessionNotFound => 'انتهى تسجيل الدخول هذا بالفعل.';

  @override
  String get passwordHint => '12 حرفًا على الأقل.';

  @override
  String get passwordSet => 'تم تعيين كلمة المرور. يمكنك تسجيل الدخول الآن.';

  @override
  String welcomeTo(String platform) {
    return 'سجّل الدخول إلى $platform';
  }

  @override
  String get secondStepTitle => 'الخطوة الثانية';

  @override
  String get secondStepIntro => 'أدخل الأرقام الستة من تطبيق المصادقة.';

  @override
  String get codeLabel => 'الرمز';

  @override
  String get recoveryIntro => 'أدخل أحد رموز الاسترداد. كل رمز يعمل مرة واحدة.';

  @override
  String get recoveryLabel => 'رمز الاسترداد';

  @override
  String get useRecoveryCode => 'استخدم رمز استرداد بدلًا من ذلك';

  @override
  String get useAppCode => 'استخدم رمز التطبيق بدلًا من ذلك';

  @override
  String get verifyButton => 'تأكيد';

  @override
  String get temporaryTitle => 'اختر كلمة مرورك';

  @override
  String get temporaryIntro =>
      'سجّلت الدخول بكلمة مرور مؤقتة. اختر كلمة مرور خاصة للمتابعة.';

  @override
  String get currentPasswordLabel => 'كلمة المرور المؤقتة';

  @override
  String get signUpTitle => 'إنشاء حساب';

  @override
  String get signUpButton => 'إنشاء الحساب';

  @override
  String get signUpLink => 'جديد هنا؟ أنشئ حسابًا';

  @override
  String get signUpCheckEmail => 'افتح بريدك وأكّد عنوانك ثم سجّل الدخول.';

  @override
  String get signUpClosed => 'التسجيل مغلق حاليًا. اطلب دعوة من مؤسستك.';

  @override
  String inviteFor(String email, String role) {
    return 'دعوة إلى $email بصفة $role.';
  }

  @override
  String inviteWrongAccount(String email) {
    return 'سجّلت الدخول باسم $email. اخرج واستخدم البريد المدعو.';
  }

  @override
  String get noOrganizationRetry => 'تحقق مرة أخرى';

  @override
  String get unreachable => 'تعذّر الوصول إلى الخادم. تحقق من اتصالك.';

  @override
  String get callsEmpty => 'لا توجد مكالمات بعد.';

  @override
  String get accountTitle => 'حسابي';

  @override
  String get handleLabel => 'المعرّف';

  @override
  String get handleHint => 'تغيّره مؤسستك.';

  @override
  String get loginsTitle => 'الأماكن التي سجّلت الدخول منها';

  @override
  String get thisDevice => 'هذا الجهاز';

  @override
  String get unknownDevice => 'جهاز غير معروف';

  @override
  String lastUsed(String when) {
    return 'آخر استخدام $when';
  }

  @override
  String get signOutDevice => 'إنهاء هذا الدخول';

  @override
  String get signOutOthers => 'تسجيل الخروج من الأماكن الأخرى';

  @override
  String get switchOrganization => 'تبديل المؤسسة';

  @override
  String get backButton => 'رجوع';

  @override
  String get closeButton => 'إغلاق';

  @override
  String get cancelButton => 'إلغاء';

  @override
  String get okButton => 'حسنًا';

  @override
  String get copyButton => 'نسخ';

  @override
  String get cutButton => 'قص';

  @override
  String get pasteButton => 'لصق';

  @override
  String get selectAllButton => 'تحديد الكل';

  @override
  String get menuButton => 'القائمة';

  @override
  String get timeJustNow => 'الآن';

  @override
  String timeMinutesAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'قبل $count دقيقة',
      few: 'قبل $count دقائق',
      two: 'قبل دقيقتين',
      one: 'قبل دقيقة',
    );
    return '$_temp0';
  }

  @override
  String timeHoursAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'قبل $count ساعة',
      few: 'قبل $count ساعات',
      two: 'قبل ساعتين',
      one: 'قبل ساعة',
    );
    return '$_temp0';
  }

  @override
  String timeDaysAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'قبل $count يومًا',
      few: 'قبل $count أيام',
      two: 'قبل يومين',
      one: 'أمس',
    );
    return '$_temp0';
  }
}
