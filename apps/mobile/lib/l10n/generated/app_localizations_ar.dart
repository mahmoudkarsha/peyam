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

  @override
  String get addButton => 'إضافة';

  @override
  String get addByHandle => 'أضف بالمعرّف، مثل @sara';

  @override
  String get addContact => 'إضافة جهة اتصال';

  @override
  String get addMembers => 'إضافة أعضاء';

  @override
  String get admin => 'مشرف';

  @override
  String get attachFile => 'إرفاق ملفات';

  @override
  String get callMissed => 'مكالمة فائتة';

  @override
  String get callRecorded => 'مسجّلة';

  @override
  String get callTitle => 'مكالمة';

  @override
  String get callVideo => 'مكالمة فيديو';

  @override
  String get callVoice => 'مكالمة صوتية';

  @override
  String get changePicture => 'تغيير الصورة';

  @override
  String get channel => 'قناة';

  @override
  String get channelHint =>
      'في القناة يمكن للمشرفين فقط النشر، ويكتفي الأعضاء بالقراءة.';

  @override
  String get channelReadOnly => 'يمكن لمشرفي القناة فقط النشر هنا.';

  @override
  String get connecting => 'جارٍ الاتصال…';

  @override
  String get contactAdded => 'تمت الإضافة إلى جهات الاتصال';

  @override
  String get contactsHint =>
      'تُحفظ جهات الاتصال مع حسابك، وهي نفسها على الهاتف وفي المتصفح.';

  @override
  String get conversationInfo => 'معلومات المحادثة';

  @override
  String get conversationStart => 'هذه بداية المحادثة';

  @override
  String get copied => 'تم النسخ';

  @override
  String get copyText => 'نسخ النص';

  @override
  String get createButton => 'إنشاء';

  @override
  String get deleteButton => 'حذف';

  @override
  String get deleteChannel => 'حذف القناة';

  @override
  String get deleteConversationConfirm =>
      'حذف هذه المحادثة؟ ستُحذف جميع الرسائل لدى جميع الأعضاء. لا يمكن التراجع عن ذلك.';

  @override
  String get deleteGroup => 'حذف المجموعة';

  @override
  String get deleteMessageConfirm => 'حذف هذه الرسالة لدى الجميع؟';

  @override
  String get discardMessage => 'تجاهل';

  @override
  String get discardRecording => 'حذف التسجيل';

  @override
  String get editMessage => 'تعديل';

  @override
  String get editingMessage => 'تعديل الرسالة';

  @override
  String fileActions(String name) {
    return 'إجراءات $name';
  }

  @override
  String get fileRefused => 'رُفض الملف ولم يُرسل.';

  @override
  String get fileSaved => 'تم حفظ الملف';

  @override
  String fileTooLargeFor(String limit) {
    return 'هذا الملف كبير جدًا. الحد الأقصى $limit.';
  }

  @override
  String get fromCamera => 'الكاميرا';

  @override
  String get fromFiles => 'ملف';

  @override
  String get fromGallery => 'الصور ومقاطع الفيديو';

  @override
  String get group => 'مجموعة';

  @override
  String get groupHint => 'يمكن لكل من في المجموعة الكتابة.';

  @override
  String get groupName => 'الاسم';

  @override
  String get handleNotFound => 'لا يوجد أحد بهذا المعرّف.';

  @override
  String lastSeen(String time) {
    return 'آخر ظهور $time';
  }

  @override
  String get leaveButton => 'مغادرة';

  @override
  String get leaveChannel => 'مغادرة القناة';

  @override
  String get leaveConfirm => 'مغادرة هذه المحادثة؟';

  @override
  String get leaveGroup => 'مغادرة المجموعة';

  @override
  String get likeButton => 'إرسال إعجاب';

  @override
  String get linkNotOpened => 'تعذّر فتح الرابط.';

  @override
  String get loadOlder => 'تحميل الرسائل الأقدم';

  @override
  String get makeAdmin => 'تعيين كمشرف';

  @override
  String memberActions(String name) {
    return 'إجراءات $name';
  }

  @override
  String memberCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count عضوًا',
      few: '$count أعضاء',
      two: 'عضوان',
      one: 'عضو واحد',
    );
    return '$_temp0';
  }

  @override
  String get messageDeleted => 'تم حذف هذه الرسالة';

  @override
  String get messageEdited => 'معدّلة';

  @override
  String get messageFile => 'ملف';

  @override
  String get messagePhoto => 'صورة';

  @override
  String get messageUnknown => 'تحتاج هذه الرسالة إلى إصدار أحدث من التطبيق.';

  @override
  String get messageVideo => 'فيديو';

  @override
  String get messageVoice => 'رسالة صوتية';

  @override
  String get microphoneRefused =>
      'لا يمكن تسجيل رسالة صوتية دون الميكروفون. يمكنك السماح به من إعدادات الهاتف.';

  @override
  String get newChannel => 'قناة جديدة';

  @override
  String get newChat => 'محادثة جديدة';

  @override
  String get newConversation => 'محادثة جديدة';

  @override
  String get newGroup => 'مجموعة جديدة';

  @override
  String get noMessages => 'لا توجد رسائل بعد';

  @override
  String get offline => 'غير متصل';

  @override
  String get online => 'متصل';

  @override
  String get pauseButton => 'إيقاف مؤقت';

  @override
  String get pauseRecording => 'إيقاف التسجيل مؤقتًا';

  @override
  String get permissionRefused =>
      'لا يملك التطبيق الإذن بذلك. يمكنك السماح به من إعدادات الهاتف.';

  @override
  String get playButton => 'تشغيل';

  @override
  String playbackSpeed(String speed) {
    return 'سرعة التشغيل $speed×';
  }

  @override
  String get poke => 'نكز';

  @override
  String get pokeSent => 'تم إرسال النكزة';

  @override
  String pokedBy(String name) {
    return '$name نكزك';
  }

  @override
  String get quoteUnavailable => 'الرسالة غير متاحة';

  @override
  String get recordVoice => 'تسجيل رسالة صوتية';

  @override
  String get recording => 'جارٍ التسجيل';

  @override
  String get recordingConfirm => 'فهمت';

  @override
  String get recordingOffBody =>
      'لم تعد المكالمات مسجّلة. يُحتفظ بالتسجيلات السابقة وفق سياسة المؤسسة.';

  @override
  String get recordingOffTitle => 'لم تعد المكالمات مسجّلة';

  @override
  String get recordingOnBody =>
      'أصبحت المكالمات في هذه المؤسسة مسجّلة. لا يمكن الوصول إلى التسجيلات إلا لمالكي المؤسسة.';

  @override
  String get recordingOnTitle => 'أصبحت المكالمات مسجّلة';

  @override
  String get removeAdmin => 'إزالة الإشراف';

  @override
  String get removeButton => 'إزالة';

  @override
  String removeContact(String name) {
    return 'إزالة $name من جهات الاتصال';
  }

  @override
  String removeMemberConfirm(String name) {
    return 'إزالة $name؟';
  }

  @override
  String get removePicture => 'إزالة الصورة';

  @override
  String get renameButton => 'إعادة التسمية';

  @override
  String get reply => 'رد';

  @override
  String replyingTo(String name) {
    return 'الرد على $name';
  }

  @override
  String get resumeRecording => 'متابعة التسجيل';

  @override
  String get reviewRecording => 'إيقاف ومراجعة';

  @override
  String get saveFile => 'حفظ';

  @override
  String get searchHint => 'بحث';

  @override
  String get searchNothing => 'لا توجد نتائج';

  @override
  String get sendButton => 'إرسال';

  @override
  String get shareFile => 'مشاركة';

  @override
  String get slideToCancel => 'اسحب للإلغاء';

  @override
  String get statusChecking => 'يجري فحصه من الفيروسات';

  @override
  String get statusDelivered => 'وصلت';

  @override
  String get statusRead => 'قُرئت';

  @override
  String get statusSending => 'جارٍ الإرسال';

  @override
  String get statusSent => 'أُرسلت';

  @override
  String get statusWaiting => 'بانتظار الاتصال';

  @override
  String get typing => 'يكتب…';

  @override
  String typingOne(String name) {
    return '$name يكتب…';
  }

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count رسالة غير مقروءة',
      few: '$count رسائل غير مقروءة',
      two: 'رسالتان غير مقروءتين',
      one: 'رسالة غير مقروءة',
      zero: 'لا رسائل غير مقروءة',
    );
    return '$_temp0';
  }

  @override
  String get videoFailed => 'تعذّر تشغيل الفيديو.';

  @override
  String get voiceHoldHint => 'اضغط مطولًا للتسجيل وارفع إصبعك للإرسال';

  @override
  String get voicePosition => 'الموضع في الرسالة الصوتية';

  @override
  String get writeMessage => 'اكتب رسالة…';

  @override
  String get errorPasswordNeeded => 'سجّل الدخول بكلمة المرور.';

  @override
  String get errorSecondFactorNeeded =>
      'يتطلب هذا الخطوة الثانية لتسجيل الدخول.';

  @override
  String get errorConfirmationFailed => 'كلمة المرور أو الرمز غير صحيح.';

  @override
  String get errorMailServerMissing => 'لا يمكن إرسال رسائل البريد حاليًا.';

  @override
  String get errorFileStorageUnavailable =>
      'لا يمكن حفظ الملفات أو قراءتها حاليًا.';

  @override
  String get errorIdempotencyKeyReused => 'أُرسل هذا من قبل بمحتوى مختلف.';

  @override
  String get errorOrganizationLimitReached => 'لا يمكن إضافة مؤسسة أخرى.';

  @override
  String get errorOrganizationSlugTaken =>
      'هذا الاسم المختصر مستخدم لمؤسسة أخرى.';

  @override
  String get errorCustomerNotFound => 'لم يُعثر على العميل.';

  @override
  String get errorCustomerOwnerActive => 'سجّل المالك دخوله من قبل.';

  @override
  String get errorCustomerLimitBelowOrganizations =>
      'لدى العميل مؤسسات أكثر من ذلك.';

  @override
  String get errorPlatformUserNotFound => 'لم يُعثر على المستخدم.';

  @override
  String get errorPlatformUserSelfBan => 'لا يمكنك حظر نفسك.';

  @override
  String get errorMailHostNotAllowed => 'لا يمكن استخدام خادم البريد هذا.';

  @override
  String get errorMailPasswordRequired => 'يحتاج خادم البريد إلى كلمة مروره.';

  @override
  String get errorMailTestFailed => 'لم تُرسل الرسالة التجريبية.';

  @override
  String get errorJobNotFound => 'لم يُعثر على المهمة.';

  @override
  String get errorJobNotFailed => 'لم تفشل المهمة.';

  @override
  String get errorAccountInOtherCustomer => 'ينتمي هذا الشخص إلى عميل آخر.';

  @override
  String get errorInvitationNotPending =>
      'لم يعد من الممكن استخدام هذه الدعوة.';

  @override
  String get errorInvitationOtherAddress => 'هذه الدعوة لعنوان بريد آخر.';

  @override
  String get jumpToNewest => 'الانتقال إلى الأحدث';

  @override
  String get emojiButton => 'رموز تعبيرية';

  @override
  String get errorContactsFull => 'قائمة جهات الاتصال ممتلئة.';

  @override
  String get callIncomingVoice => 'مكالمة صوتية واردة';

  @override
  String get callIncomingVideo => 'مكالمة فيديو واردة';

  @override
  String get callGroupVoice => 'مكالمة صوتية جماعية';

  @override
  String get callGroupVideo => 'مكالمة فيديو جماعية';

  @override
  String get callRinging => 'يرن…';

  @override
  String get callReconnecting => 'جارٍ إعادة الاتصال…';

  @override
  String get callAccept => 'قبول';

  @override
  String get callDecline => 'رفض';

  @override
  String get callHangUp => 'إنهاء';

  @override
  String get callLeave => 'مغادرة المكالمة';

  @override
  String get callMute => 'كتم';

  @override
  String get callUnmute => 'إلغاء الكتم';

  @override
  String get callCamera => 'الكاميرا';

  @override
  String get callSwitchCamera => 'تبديل الكاميرا';

  @override
  String get callSpeaker => 'مكبر الصوت';

  @override
  String get callShareScreen => 'مشاركة الشاشة';

  @override
  String get callStopShare => 'إيقاف المشاركة';

  @override
  String get callYouShare => 'أنت تشارك شاشتك. يمكن لكل من في المكالمة رؤيتها.';

  @override
  String callSharesScreen(String name) {
    return '$name يشارك شاشته';
  }

  @override
  String get callMinimise => 'تصغير';

  @override
  String get callReturn => 'العودة إلى المكالمة';

  @override
  String get callPeople => 'المشاركون';

  @override
  String get callYou => 'أنت';

  @override
  String get callMicOn => 'الميكروفون مفعّل';

  @override
  String get callMicOff => 'الميكروفون مكتوم';

  @override
  String callCameraPicture(String name) {
    return 'فيديو $name';
  }

  @override
  String callScreenPicture(String name) {
    return 'شاشة $name';
  }

  @override
  String callPersonActions(String name) {
    return 'خيارات $name';
  }

  @override
  String callMutePerson(String name) {
    return 'كتم صوت $name';
  }

  @override
  String callStopCamera(String name) {
    return 'إيقاف كاميرا $name';
  }

  @override
  String callStopScreen(String name) {
    return 'إيقاف مشاركة شاشة $name';
  }

  @override
  String callRemovePerson(String name) {
    return 'إزالة $name من المكالمة';
  }

  @override
  String callRemoveConfirm(String name) {
    return 'إزالة $name من المكالمة؟';
  }

  @override
  String get callEndForAll => 'إنهاء المكالمة للجميع';

  @override
  String get callEndForAllConfirm => 'إنهاء المكالمة للجميع؟';

  @override
  String get callRecordingActive => 'تسجيل';

  @override
  String get callRecordedNotice =>
      'هذه المكالمة مسجّلة. لا يمكن الوصول إلى التسجيلات إلا لمالكي المؤسسة.';

  @override
  String get callRecordedTitle => 'هذه المكالمة مسجّلة';

  @override
  String get callContinue => 'انضم إلى المكالمة';

  @override
  String get callRunning => 'مكالمة جارية';

  @override
  String callPeopleCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مشارك',
      many: '$count مشاركًا',
      few: '$count مشاركين',
      two: 'مشاركان',
      one: 'مشارك واحد',
    );
    return '$_temp0';
  }

  @override
  String get callJoin => 'انضمام';

  @override
  String get callOverEnded => 'انتهت المكالمة';

  @override
  String get callOverRejected => 'تم رفض المكالمة';

  @override
  String get callOverNoAnswer => 'لا يوجد رد';

  @override
  String get callOverElsewhere => 'تم الرد على جهاز آخر';

  @override
  String get callOverFailed => 'انقطعت المكالمة';

  @override
  String get callOverModerator => 'تم إنهاء المكالمة للجميع';

  @override
  String get callOverRemoved => 'تمت إزالتك من المكالمة';

  @override
  String get callNoAnswerVoice => 'مكالمة صوتية، لا يوجد رد';

  @override
  String get callNoAnswerVideo => 'مكالمة فيديو، لا يوجد رد';

  @override
  String callStartAgain(String name) {
    return 'الاتصال بـ $name مجددًا';
  }

  @override
  String get callOngoingNotification => 'مكالمة جارية';

  @override
  String get callChannel => 'المكالمات';

  @override
  String get messagesChannel => 'الرسائل';

  @override
  String get pushTitle => 'الإشعارات';

  @override
  String get pushAskTitle => 'تفعيل الإشعارات؟';

  @override
  String get pushAskBody =>
      'عندها تعرف بالرسائل والمكالمات الجديدة حتى والتطبيق مغلق. تصل عبر خدمة إشعارات Google أو Apple.';

  @override
  String get pushAllow => 'تفعيل';

  @override
  String get pushLater => 'ليس الآن';

  @override
  String get pushSwitchHint => 'الرسائل والمكالمات الجديدة والتطبيق مغلق';

  @override
  String get pushUnavailable => 'الإشعارات غير مُعدّة لهذا التطبيق.';

  @override
  String get pushDenied =>
      'الهاتف يحظر إشعارات هذا التطبيق. اسمح بها من إعدادات الهاتف.';

  @override
  String get pushFailed => 'تعذّر تفعيل الإشعارات. حاول لاحقًا.';

  @override
  String get errorSecondStepRequired => 'هنا تلزم خطوة ثانية.';

  @override
  String get errorCustomerNameWrong => 'الاسم لا يطابق العميل.';

  @override
  String get errorCustomerDeleted => 'تم حذف هذا العميل.';

  @override
  String get errorCustomerNotDeleted => 'هذا العميل غير محذوف.';

  @override
  String get errorCustomerErased => 'تم محو هذا العميل نهائياً.';

  @override
  String get errorSubscriptionEnded => 'انتهى اشتراك مؤسستك.';

  @override
  String get errorFeatureNotInPlan => 'خطتك لا تشمل هذا.';

  @override
  String get errorPlanNotFound => 'هذه الخطة غير موجودة.';

  @override
  String get errorPlanNameTaken => 'توجد خطة بهذا الاسم من قبل.';

  @override
  String get errorPlanInUse => 'هذه الخطة قيد الاستخدام.';

  @override
  String get errorPlanIsDefault => 'هذه هي الخطة الافتراضية.';

  @override
  String get errorPlanRetired => 'لم تعد هذه الخطة متاحة.';

  @override
  String get errorCustomerAbovePlan =>
      'يستخدم العميل أكثر مما تسمح به هذه الخطة.';

  @override
  String get errorPaymentNotFound => 'هذه الدفعة غير موجودة.';

  @override
  String get errorPaymentNotNewest => 'لا يمكن إزالة إلا أحدث دفعة.';

  @override
  String get secondStepSetupTitle => 'أعدّ خطوة ثانية';

  @override
  String get secondStepSetupText =>
      'تطلب مؤسستك من الجميع خطوة ثانية عند الدخول. أكّد كلمة المرور ثم أعدّها للمتابعة.';

  @override
  String get secondStepAgainText =>
      'تم هذا الدخول دون خطوتك الثانية. سجّل الدخول من جديد بها.';

  @override
  String get secondStepSignInAgain => 'تسجيل الدخول من جديد';

  @override
  String secondStepWorkIn(String name) {
    return 'العمل في $name';
  }

  @override
  String get secondStepCardTitle => 'تسجيل الدخول بخطوتين';

  @override
  String get secondStepEnableText =>
      'أكّد كلمة المرور، ثم اربط تطبيق المصادقة.';

  @override
  String get secondStepIsOn => 'الخطوة الثانية مفعّلة.';

  @override
  String get secondStepIsOff => 'الخطوة الثانية معطّلة.';

  @override
  String get secondStepTurnOn => 'تفعيل';

  @override
  String get secondStepTurnOff => 'تعطيل';

  @override
  String get secondStepTurnOffText =>
      'بعدها تكفي كلمة المرور وحدها لتسجيل الدخول.';

  @override
  String get secondStepNewCodes => 'رموز استرداد جديدة';

  @override
  String get secondStepNewCodesText =>
      'ستتوقف رموز الاسترداد القديمة عن العمل.';

  @override
  String get secondStepKeyText =>
      'أضف هذا المفتاح إلى تطبيق المصادقة، ثم أدخل الأرقام الستة التي يعرضها.';

  @override
  String get secondStepCopyKey => 'نسخ المفتاح';

  @override
  String get secondStepOpenApp => 'فتح تطبيق المصادقة';

  @override
  String get secondStepNoApp =>
      'لم يُعثر على تطبيق مصادقة. ثبّت تطبيقاً ثم أضف المفتاح.';

  @override
  String get secondStepCodesTitle => 'احتفظ برموز الاسترداد';

  @override
  String get secondStepCodesText =>
      'يمكنك بأحدها تسجيل الدخول دون تطبيق المصادقة. لن تظهر إلا الآن.';

  @override
  String get secondStepCodesSaved => 'حفظتها';

  @override
  String get unknownPerson => 'مستخدم غير معروف';

  @override
  String get callsAll => 'الكل';

  @override
  String get callsMissed => 'الفائتة';

  @override
  String get callsNoneMissed => 'لا توجد مكالمات فائتة';

  @override
  String get readOnlyNotice =>
      'انتهت الخطة. يمكن قراءة كل شيء، ولا يمكن تغيير أو إرسال شيء.';

  @override
  String get readOnlyHint => 'غير ممكن: انتهت الخطة وكل شيء للقراءة فقط.';

  @override
  String planReminder(String date, String until) {
    return 'انتهت المدة المدفوعة في $date. ابتداءً من $until يصبح كل شيء للقراءة فقط.';
  }

  @override
  String get chatExport => 'تصدير المحادثة';

  @override
  String get fileNoApp => 'لا يوجد تطبيق على هذا الهاتف يفتح هذا الملف.';

  @override
  String get fileNotOpened => 'تعذّر فتح الملف.';

  @override
  String get messageNotSent => 'لم تُرسل';

  @override
  String uploadPercent(int percent) {
    return '$percent%';
  }

  @override
  String removeContactConfirm(String name) {
    return 'إزالة $name من جهات الاتصال؟';
  }

  @override
  String peopleSelected(int count) {
    return 'تم تحديد $count';
  }

  @override
  String get signedOutPlain => 'تم تسجيل خروجك.';

  @override
  String get signedOutElsewhere => 'سجّلت الدخول على جهاز آخر.';

  @override
  String get signedOutByAdmin => 'قام أحد المشرفين بتسجيل خروجك.';

  @override
  String get signedOutBlocked => 'تم حظر حسابك.';

  @override
  String get signedOutMembership => 'لم تعد عضوًا في هذه المؤسسة.';
}
