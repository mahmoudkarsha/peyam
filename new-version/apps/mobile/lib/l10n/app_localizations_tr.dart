// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Turkish (`tr`).
class AppLocalizationsTr extends AppLocalizations {
  AppLocalizationsTr([String locale = 'tr']) : super(locale);

  @override
  String get formSaving => 'Yükleniyor…';

  @override
  String get screenLoading => 'Yükleniyor…';

  @override
  String get signInTitle => 'Giriş yap';

  @override
  String get signInButton => 'Giriş yap';

  @override
  String get signOut => 'Çıkış yap';

  @override
  String get signOutConfirm => 'Bu cihazdan çıkış yapılsın mı?';

  @override
  String get emailLabel => 'E-posta';

  @override
  String get passwordLabel => 'Şifre';

  @override
  String get forgotPassword => 'Şifrenizi mi unuttunuz?';

  @override
  String get inviteOnly => 'Hesaplar, kuruluşunuzun daveti ile oluşturulur.';

  @override
  String get forgotTitle => 'Şifreyi sıfırla';

  @override
  String get forgotIntro =>
      'E-posta adresinizi girin, yeni bir şifre belirlemeniz için size bir bağlantı gönderelim.';

  @override
  String get forgotSent =>
      'Bu e-posta adresine ait bir hesap varsa sıfırlama bağlantısı yolda.';

  @override
  String get forgotButton => 'Sıfırlama bağlantısı gönder';

  @override
  String get backToSignIn => 'Girişe dön';

  @override
  String get newPasswordTitle => 'Bir şifre belirleyin';

  @override
  String get newPasswordLabel => 'Yeni şifre';

  @override
  String get confirmPasswordLabel => 'Şifreyi onaylayın';

  @override
  String get passwordsDontMatch => 'Şifreler eşleşmiyor.';

  @override
  String get savePassword => 'Şifreyi kaydet';

  @override
  String get linkInvalid => 'Bu bağlantı geçersiz veya süresi dolmuş.';

  @override
  String get sessionEnded => 'Oturumunuz sona erdi. Lütfen tekrar giriş yapın.';

  @override
  String get inviteTitle => 'Davet';

  @override
  String inviteJoin(String org) {
    return '$org kuruluşuna katılın';
  }

  @override
  String get inviteAccept => 'Daveti kabul et';

  @override
  String get inviteCreate => 'Hesap oluştur ve katıl';

  @override
  String get yourName => 'Adınız';

  @override
  String get inviteSignIn =>
      'Zaten bir hesabınız var. Daveti kabul etmek için giriş yapın.';

  @override
  String get haveInviteLink => 'Davet bağlantısıyla katıl';

  @override
  String get pasteInvite => 'E-postanızdaki davet bağlantısını yapıştırın';

  @override
  String get errorInviteLinkInvalid => 'Bu bir davet bağlantısına benzemiyor.';

  @override
  String get continueButton => 'Devam';

  @override
  String get noOrganizationTitle => 'Kuruluş yok';

  @override
  String get chooseOrganization => 'Devam etmek için bir kuruluş seçin:';

  @override
  String get noOrganization =>
      'Henüz hiçbir kuruluşun üyesi değilsiniz. Yöneticinizden bir davet isteyin.';

  @override
  String get navChats => 'Sohbetler';

  @override
  String get navContacts => 'Kişiler';

  @override
  String get navCalls => 'Arama';

  @override
  String get navSettings => 'Ayarlar';

  @override
  String get chatsEmpty =>
      'Henüz sohbet yok. Sohbete başlamak için bir kişi ekleyin.';

  @override
  String get contactsEmpty => 'Henüz kişi yok.';

  @override
  String get nameLabel => 'Görünen ad';

  @override
  String get bioLabel => 'Hakkında';

  @override
  String get profileSaved => 'Profil kaydedildi';

  @override
  String get languageLabel => 'Dil';

  @override
  String get themeLabel => 'Tema';

  @override
  String get themeSystem => 'Sistem';

  @override
  String get themeLight => 'Açık';

  @override
  String get themeDark => 'Koyu';

  @override
  String get roleOwner => 'Sahip';

  @override
  String get roleAdmin => 'Yönetici';

  @override
  String get roleMember => 'Üye';

  @override
  String get saveButton => 'Kaydet';

  @override
  String get screenTryAgain => 'Tekrar dene';

  @override
  String get formStay => 'İptal';

  @override
  String get formLeave => 'Vazgeç';

  @override
  String get errorNoConnection => 'Ağ hatası. Bağlantınızı kontrol edin.';

  @override
  String get errorRateLimited => 'Çok fazla istek. Lütfen biraz yavaşlayın.';

  @override
  String get errorInternalError => 'Bir sorun oluştu. Lütfen tekrar deneyin.';

  @override
  String get errorForbidden => 'Bunu yapma izniniz yok.';

  @override
  String get errorInvalidEmailOrPassword => 'E-posta veya şifre hatalı.';

  @override
  String get errorInviteNotFound => 'Bu davet bağlantısı geçerli değil.';

  @override
  String get errorInviteInvalid =>
      'Bu davetin süresi dolmuş veya daha önce kullanılmış.';

  @override
  String get errorInviteEmailMismatch =>
      'Bu davet farklı bir e-posta adresi için.';

  @override
  String get errorAccountExists =>
      'Bu e-posta adresiyle bir hesap zaten var. Kabul etmek için giriş yapın.';

  @override
  String get errorOrganizationSuspended => 'Kuruluşunuz askıya alındı.';

  @override
  String get errorFileTooLarge => 'Dosya çok büyük.';

  @override
  String get errorFileTypeNotSupported => 'Bu dosya türüne izin verilmiyor.';

  @override
  String get errorMemberHandleTaken => 'Bu kullanıcı adı zaten alınmış.';

  @override
  String get errorConversationReadOnly =>
      'Buraya yalnızca kanal yöneticileri mesaj gönderebilir.';

  @override
  String get errorCallDisabled => 'Kuruluşunuzda aramalar devre dışı.';

  @override
  String get errorCallVideoDisabled =>
      'Kuruluşunuzda görüntülü aramalar devre dışı.';

  @override
  String get errorCallBusy => 'Kullanıcı meşgul.';

  @override
  String get errorCallAlreadyJoined => 'Zaten bir aramadasınız.';

  @override
  String get errorCallNotSupported => 'Kanallarda arama yapılamaz.';

  @override
  String get errorCallInProgress =>
      'Bu sohbette zaten devam eden bir arama var.';

  @override
  String get errorMediaServerUnavailable =>
      'Bu sunucuda grup aramaları kullanılamıyor.';

  @override
  String get errorCallFull => 'Bu arama dolu.';

  @override
  String get errorRecordingUnavailable =>
      'Bu sunucuda arama kaydı kullanılamıyor.';

  @override
  String get errorCallScreenSharingDisabled =>
      'Kuruluşunda ekran paylaşımı kapalı.';

  @override
  String get errorCallGroupDisabled => 'Kuruluşunda grup aramaları kapalı.';

  @override
  String get errorCallNotFound => 'Bu arama zaten sona erdi.';

  @override
  String get errorCallRemoved => 'Bu aramadan çıkarıldınız.';

  @override
  String get errorCallNotJoined => 'Önce aramaya katılın.';

  @override
  String formOptional(String label) {
    return '$label (isteğe bağlı)';
  }

  @override
  String get formLeaveTitle => 'Kaydetmeden çıkılsın mı?';

  @override
  String get formLeaveText => 'Yazdıkların kaybolacak.';

  @override
  String get screenLoadFailed => 'Bu yüklenemedi.';

  @override
  String get screenNotFound => 'Bu yok ya da artık yok.';

  @override
  String get fieldErrorRequired => 'Bunu doldur';

  @override
  String get fieldErrorWrongFormat => 'Bu doğru görünmüyor';

  @override
  String get fieldErrorTooShort => 'Bu çok kısa';

  @override
  String get fieldErrorTooLong => 'Bu çok uzun';

  @override
  String get fieldErrorTooSmall => 'Bu çok küçük';

  @override
  String get fieldErrorTooLarge => 'Bu çok büyük';

  @override
  String get fieldErrorNotAllowed => 'Değerlerden birini seç';

  @override
  String get fieldErrorUnknownField => 'Bu kaydedilemez';

  @override
  String get errorValidationFailed =>
      'Bazı değerler yanlış. Kontrol edip tekrar dene.';

  @override
  String get errorUnauthenticated => 'Devam etmek için yeniden giriş yap.';

  @override
  String get errorNotFound => 'Bu yok ya da artık yok.';

  @override
  String get errorConcurrentChange =>
      'Bu arada biri bunu değiştirdi. Yeniden yükle.';

  @override
  String get errorOverloaded => 'Şu anda çok yoğunuz. Birazdan tekrar dene.';

  @override
  String get errorNoOrganization => 'Bir kuruluş seç.';

  @override
  String get errorPasswordChangeRequired => 'Önce kendi parolanı seç.';

  @override
  String get errorLoginDisabled => 'Giriş şu anda kapalı.';

  @override
  String get errorRequestTooLarge => 'Bir seferde çok fazla. Daha az gönder.';

  @override
  String get errorPlanLimitReached => 'Kuruluşunun planında buna yer yok.';

  @override
  String get errorMemberNotFound => 'Bu kuruluşta böyle biri yok.';

  @override
  String get errorMemberExists => 'Bu kişi zaten kuruluşta.';

  @override
  String get errorMemberIsSelf =>
      'Kendini çıkaramazsın. Bunun yerine kuruluştan ayrıl.';

  @override
  String get errorOrganizationLastOwner =>
      'Kuruluşun bir sahibi olmalı. Önce başkasını sahip yap.';

  @override
  String get errorOrganizationUploadLimitTooHigh =>
      'Sunucu bu kadar büyük dosya kabul etmiyor.';

  @override
  String get errorConversationNotFound => 'Bu sohbet yok.';

  @override
  String get errorConversationIsDirect => 'Bu, birebir sohbette yapılamaz.';

  @override
  String get errorConversationWithSelf => 'Başka birini seç.';

  @override
  String get errorConversationMemberNotFound => 'Bu kişi sohbette değil.';

  @override
  String get errorConversationLastAdmin =>
      'Grubun bir yöneticisi olmalı. Önce başkasını yönetici yap.';

  @override
  String get errorMessageNotFound => 'Bu mesaj artık yok.';

  @override
  String get errorMessageNotEditable => 'Bu mesaj düzenlenemez.';

  @override
  String get errorMessageClientIdTaken =>
      'Mesaj gönderilemedi. Yeniden gönder.';

  @override
  String get errorMessageQuoteNotFound => 'Yanıtladığın mesaj artık yok.';

  @override
  String get errorChangesCursorExpired => 'Sohbetlerin yeniden yüklenmeli.';

  @override
  String get errorFileNotFound => 'Bu dosya yok.';

  @override
  String get errorFilePendingLimitReached =>
      'Çok fazla dosya kontrol ediliyor. Biraz bekle.';

  @override
  String get errorFileNotReady => 'Dosya henüz hazır değil.';

  @override
  String get errorFileNotUsable => 'Bu dosya burada kullanılamaz.';

  @override
  String get errorFileNotViewable => 'Bu dosya gösterilemiyor. İndir.';

  @override
  String get errorFileInUse => 'Dosya kullanılıyor.';

  @override
  String get errorPushSubscriptionNotFound =>
      'Bildirim aboneliği zaten kaldırılmış.';

  @override
  String get errorPushDeviceNotFound => 'Bu cihaz zaten kaldırılmış.';

  @override
  String get errorLiveTicketInvalid => 'Bağlantı açılamadı. Tekrar dene.';

  @override
  String get errorLiveOriginNotAllowed => 'Bu site bağlanamaz.';

  @override
  String get errorLiveConnectionLimitReached =>
      'Uygulama çok fazla yerde açık. Birini kapat.';

  @override
  String get errorCallIsDirect => 'Bu aramada bu yapılamaz.';

  @override
  String get errorCallNeedsMediaServer => 'Aramayı yeniden başlat.';

  @override
  String get errorCallNotRinging => 'Arama artık çalmıyor.';

  @override
  String get errorCallParticipantNotFound => 'Bu kişi aramada değil.';

  @override
  String get errorCallParticipantIsSelf =>
      'Kendini çıkaramazsın. Bunun yerine aramayı kapat.';

  @override
  String get errorMediaServerSignatureInvalid =>
      'Aramalar doğru kurulmamış. Desteğe sor.';

  @override
  String get errorMediaServerEventMismatch =>
      'Aramalar doğru kurulmamış. Desteğe sor.';

  @override
  String get errorRecordingSpaceFull =>
      'Bu arama kaydedilmeli ama yer yok. Desteğe sor.';

  @override
  String get errorRecordingNotFound => 'Bu kayıt yok.';

  @override
  String get errorRecordingNotReady => 'Kayıt henüz hazır değil.';

  @override
  String get errorEmailNotVerified =>
      'Önce e-posta adresini doğrula. Gönderdiğimiz e-postaya bak.';

  @override
  String get errorBanned => 'Hesabın askıya alındı.';

  @override
  String get errorInvalidCode => 'Bu kod yanlış.';

  @override
  String get errorTooManyCodes => 'Çok fazla deneme. Yeniden giriş yap.';

  @override
  String get errorAccountLocked =>
      'Çok fazla yanlış kod. Hesabın bir süre kilitlendi.';

  @override
  String get errorSecondStepExpired => 'Çok uzun sürdü. Yeniden giriş yap.';

  @override
  String get errorInvalidPassword => 'Mevcut parola yanlış.';

  @override
  String get errorSamePassword => 'Eskisi değil, yeni bir parola seç.';

  @override
  String get errorPasswordTooShort => 'En az 12 karakter kullan.';

  @override
  String get errorRegistrationDisabled => 'Şu anda kimse kayıt olamaz.';

  @override
  String get errorSessionNotFound => 'Bu oturum zaten kapanmış.';

  @override
  String get passwordHint => 'En az 12 karakter.';

  @override
  String get passwordSet => 'Parolan ayarlandı. Artık giriş yapabilirsin.';

  @override
  String welcomeTo(String platform) {
    return '$platform uygulamasına giriş yap';
  }

  @override
  String get secondStepTitle => 'İkinci adım';

  @override
  String get secondStepIntro => 'Doğrulama uygulamandaki 6 haneyi gir.';

  @override
  String get codeLabel => 'Kod';

  @override
  String get recoveryIntro =>
      'Kurtarma kodlarından birini gir. Her biri bir kez çalışır.';

  @override
  String get recoveryLabel => 'Kurtarma kodu';

  @override
  String get useRecoveryCode => 'Bunun yerine kurtarma kodu kullan';

  @override
  String get useAppCode => 'Bunun yerine uygulama kodunu kullan';

  @override
  String get verifyButton => 'Onayla';

  @override
  String get temporaryTitle => 'Kendi parolanı seç';

  @override
  String get temporaryIntro =>
      'Geçici bir parolayla giriş yaptın. Devam etmek için kendi parolanı seç.';

  @override
  String get currentPasswordLabel => 'Geçici parola';

  @override
  String get signUpTitle => 'Hesap oluştur';

  @override
  String get signUpButton => 'Hesap oluştur';

  @override
  String get signUpLink => 'Yeni misin? Hesap oluştur';

  @override
  String get signUpCheckEmail =>
      'E-postana bak ve adresini doğrula. Sonra giriş yap.';

  @override
  String get signUpClosed => 'Şu anda kayıt kapalı. Kuruluşundan davet iste.';

  @override
  String inviteFor(String email, String role) {
    return '$email için $role olarak davet.';
  }

  @override
  String inviteWrongAccount(String email) {
    return '$email olarak giriş yaptın. Çıkış yap ve davet edilen e-postayı kullan.';
  }

  @override
  String get noOrganizationRetry => 'Tekrar kontrol et';

  @override
  String get unreachable => 'Sunucuya ulaşılamıyor. Bağlantını kontrol et.';

  @override
  String get callsEmpty => 'Henüz arama yok.';

  @override
  String get accountTitle => 'Hesabım';

  @override
  String get handleLabel => 'Kullanıcı adı';

  @override
  String get handleHint => 'Kuruluşun değiştirir.';

  @override
  String get loginsTitle => 'Giriş yaptığın yerler';

  @override
  String get thisDevice => 'Bu cihaz';

  @override
  String get unknownDevice => 'Bilinmeyen cihaz';

  @override
  String lastUsed(String when) {
    return 'Son kullanım $when';
  }

  @override
  String get signOutDevice => 'Bu oturumu kapat';

  @override
  String get signOutOthers => 'Diğer yerlerden çıkış yap';

  @override
  String get switchOrganization => 'Kuruluş değiştir';

  @override
  String get backButton => 'Geri';

  @override
  String get closeButton => 'Kapat';

  @override
  String get cancelButton => 'İptal';

  @override
  String get okButton => 'Tamam';

  @override
  String get copyButton => 'Kopyala';

  @override
  String get cutButton => 'Kes';

  @override
  String get pasteButton => 'Yapıştır';

  @override
  String get selectAllButton => 'Tümünü seç';

  @override
  String get menuButton => 'Menü';

  @override
  String get timeJustNow => 'az önce';

  @override
  String timeMinutesAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count dakika önce',
      one: '1 dakika önce',
    );
    return '$_temp0';
  }

  @override
  String timeHoursAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count saat önce',
      one: '1 saat önce',
    );
    return '$_temp0';
  }

  @override
  String timeDaysAgo(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count gün önce',
      one: 'dün',
    );
    return '$_temp0';
  }
}
