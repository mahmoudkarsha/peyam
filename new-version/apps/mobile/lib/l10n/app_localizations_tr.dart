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

  @override
  String get addButton => 'Ekle';

  @override
  String get addByHandle => 'Kullanıcı adıyla ekleyin, ör. @sara';

  @override
  String get addContact => 'Kişi ekle';

  @override
  String get addMembers => 'Üye ekle';

  @override
  String get admin => 'Yönetici';

  @override
  String get attachFile => 'Dosya ekle';

  @override
  String get callMissed => 'Cevapsız arama';

  @override
  String get callRecorded => 'Kaydedildi';

  @override
  String get callTitle => 'Arama';

  @override
  String get callVideo => 'Görüntülü arama';

  @override
  String get callVoice => 'Sesli arama';

  @override
  String get changePicture => 'Resmi değiştir';

  @override
  String get channel => 'Kanal';

  @override
  String get channelHint =>
      'Kanalda yalnızca yöneticiler mesaj gönderebilir; üyeler okur.';

  @override
  String get channelReadOnly =>
      'Buraya yalnızca kanal yöneticileri mesaj gönderebilir.';

  @override
  String get connecting => 'Bağlanıyor…';

  @override
  String get contactAdded => 'Kişilere eklendi';

  @override
  String get contactsHint =>
      'Kişiler hesabınla birlikte kaydedilir; telefonda ve tarayıcıda aynıdır.';

  @override
  String get conversationInfo => 'Sohbet bilgileri';

  @override
  String get conversationStart => 'Sohbetin başlangıcı';

  @override
  String get copied => 'Kopyalandı';

  @override
  String get copyText => 'Metni kopyala';

  @override
  String get createButton => 'Oluştur';

  @override
  String get deleteButton => 'Sil';

  @override
  String get deleteChannel => 'Kanalı sil';

  @override
  String get deleteConversationConfirm =>
      'Bu sohbet silinsin mi? Tüm mesajlar her üye için silinir. Bu işlem geri alınamaz.';

  @override
  String get deleteGroup => 'Grubu sil';

  @override
  String get deleteMessageConfirm => 'Bu mesaj herkes için silinsin mi?';

  @override
  String get discardMessage => 'Vazgeç';

  @override
  String get discardRecording => 'Kaydı sil';

  @override
  String get editMessage => 'Düzenle';

  @override
  String get editingMessage => 'Mesaj düzenleniyor';

  @override
  String fileActions(String name) {
    return '$name için işlemler';
  }

  @override
  String get fileRefused => 'Dosya reddedildi ve gönderilmedi.';

  @override
  String get fileSaved => 'Dosya kaydedildi';

  @override
  String fileTooLargeFor(String limit) {
    return 'Bu dosya çok büyük. Sınır $limit.';
  }

  @override
  String get fromCamera => 'Kamera';

  @override
  String get fromFiles => 'Dosya';

  @override
  String get fromGallery => 'Fotoğraf ve videolar';

  @override
  String get group => 'Grup';

  @override
  String get groupHint => 'Gruptaki herkes yazabilir.';

  @override
  String get groupName => 'Ad';

  @override
  String get handleNotFound => 'Bu kullanıcı adıyla kimse yok.';

  @override
  String lastSeen(String time) {
    return 'son görülme $time';
  }

  @override
  String get leaveButton => 'Ayrıl';

  @override
  String get leaveChannel => 'Kanaldan ayrıl';

  @override
  String get leaveConfirm => 'Bu sohbetten ayrılmak istiyor musunuz?';

  @override
  String get leaveGroup => 'Gruptan ayrıl';

  @override
  String get likeButton => 'Beğeni gönder';

  @override
  String get linkNotOpened => 'Bağlantı açılamadı.';

  @override
  String get loadOlder => 'Eski mesajları yükle';

  @override
  String get makeAdmin => 'Yönetici yap';

  @override
  String memberActions(String name) {
    return '$name için işlemler';
  }

  @override
  String memberCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count üye',
    );
    return '$_temp0';
  }

  @override
  String get messageDeleted => 'Bu mesaj silindi';

  @override
  String get messageEdited => 'düzenlendi';

  @override
  String get messageFile => 'Dosya';

  @override
  String get messagePhoto => 'Fotoğraf';

  @override
  String get messageUnknown =>
      'Bu mesaj için uygulamanın yeni sürümü gerekiyor.';

  @override
  String get messageVideo => 'Video';

  @override
  String get messageVoice => 'Sesli mesaj';

  @override
  String get microphoneRefused =>
      'Mikrofon olmadan sesli mesaj kaydedilemez. Telefon ayarlarından izin verebilirsiniz.';

  @override
  String get newChannel => 'Yeni kanal';

  @override
  String get newChat => 'Yeni sohbet';

  @override
  String get newConversation => 'Yeni sohbet';

  @override
  String get newGroup => 'Yeni grup';

  @override
  String get noMessages => 'Henüz mesaj yok';

  @override
  String get offline => 'çevrimdışı';

  @override
  String get online => 'çevrimiçi';

  @override
  String get pauseButton => 'Duraklat';

  @override
  String get pauseRecording => 'Kaydı duraklat';

  @override
  String get permissionRefused =>
      'Uygulamanın bunun için izni yok. Telefon ayarlarından izin verebilirsiniz.';

  @override
  String get playButton => 'Oynat';

  @override
  String playbackSpeed(String speed) {
    return 'Oynatma hızı $speed×';
  }

  @override
  String get poke => 'Dürt';

  @override
  String get pokeSent => 'Dürtme gönderildi';

  @override
  String pokedBy(String name) {
    return '$name sizi dürttü';
  }

  @override
  String get quoteUnavailable => 'Mesaj kullanılamıyor';

  @override
  String get recordVoice => 'Sesli mesaj kaydet';

  @override
  String get recording => 'Kaydediliyor';

  @override
  String get recordingConfirm => 'Anladım';

  @override
  String get recordingOffBody =>
      'Aramalar artık kaydedilmiyor. Önceki kayıtlar kuruluşun politikasına göre saklanır.';

  @override
  String get recordingOffTitle => 'Aramalar artık kaydedilmiyor';

  @override
  String get recordingOnBody =>
      'Bu kuruluştaki aramalar artık kaydediliyor. Kayıtlara yalnızca kuruluş sahipleri erişebilir.';

  @override
  String get recordingOnTitle => 'Aramalar artık kaydediliyor';

  @override
  String get removeAdmin => 'Yöneticilikten çıkar';

  @override
  String get removeButton => 'Kaldır';

  @override
  String removeContact(String name) {
    return '$name kişisini kaldır';
  }

  @override
  String removeMemberConfirm(String name) {
    return '$name kaldırılsın mı?';
  }

  @override
  String get removePicture => 'Resmi kaldır';

  @override
  String get renameButton => 'Yeniden adlandır';

  @override
  String get reply => 'Yanıtla';

  @override
  String replyingTo(String name) {
    return '$name yanıtlanıyor';
  }

  @override
  String get resumeRecording => 'Kayda devam et';

  @override
  String get reviewRecording => 'Durdur ve dinle';

  @override
  String get saveFile => 'Kaydet';

  @override
  String get searchHint => 'Ara';

  @override
  String get searchNothing => 'Sonuç yok';

  @override
  String get sendButton => 'Gönder';

  @override
  String get shareFile => 'Paylaş';

  @override
  String get slideToCancel => 'İptal etmek için kaydır';

  @override
  String get statusChecking => 'Virüs taraması yapılıyor';

  @override
  String get statusDelivered => 'İletildi';

  @override
  String get statusRead => 'Okundu';

  @override
  String get statusSending => 'Gönderiliyor';

  @override
  String get statusSent => 'Gönderildi';

  @override
  String get statusWaiting => 'Bağlantı bekleniyor';

  @override
  String get typing => 'yazıyor…';

  @override
  String typingOne(String name) {
    return '$name yazıyor…';
  }

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count okunmamış mesaj',
      zero: 'Okunmamış mesaj yok',
    );
    return '$_temp0';
  }

  @override
  String get videoFailed => 'Video oynatılamıyor.';

  @override
  String get voiceHoldHint => 'Kaydetmek için basılı tut, göndermek için bırak';

  @override
  String get voicePosition => 'Sesli mesajdaki konum';

  @override
  String get writeMessage => 'Bir mesaj yazın…';

  @override
  String get errorPasswordNeeded => 'Parolanızla giriş yapın.';

  @override
  String get errorSecondFactorNeeded =>
      'Bunun için girişin ikinci adımı gerekiyor.';

  @override
  String get errorConfirmationFailed => 'Parola veya kod yanlış.';

  @override
  String get errorMailServerMissing => 'Şu anda e-posta gönderilemiyor.';

  @override
  String get errorFileStorageUnavailable =>
      'Şu anda dosyalar kaydedilemiyor veya okunamıyor.';

  @override
  String get errorIdempotencyKeyReused =>
      'Bu, daha önce farklı içerikle gönderildi.';

  @override
  String get errorOrganizationLimitReached => 'Başka bir kuruluş eklenemez.';

  @override
  String get errorOrganizationSlugTaken =>
      'Bu kısa ad başka bir kuruluşta kullanılıyor.';

  @override
  String get errorCustomerNotFound => 'Müşteri bulunamadı.';

  @override
  String get errorCustomerOwnerActive => 'Sahibi zaten giriş yaptı.';

  @override
  String get errorCustomerLimitBelowOrganizations =>
      'Müşterinin bundan fazla kuruluşu var.';

  @override
  String get errorPlatformUserNotFound => 'Kullanıcı bulunamadı.';

  @override
  String get errorPlatformUserSelfBan => 'Kendinizi engelleyemezsiniz.';

  @override
  String get errorMailHostNotAllowed => 'Bu e-posta sunucusu kullanılamaz.';

  @override
  String get errorMailPasswordRequired =>
      'E-posta sunucusu için parola gerekiyor.';

  @override
  String get errorMailTestFailed => 'Test e-postası gönderilmedi.';

  @override
  String get errorJobNotFound => 'İş bulunamadı.';

  @override
  String get errorJobNotFailed => 'İş başarısız olmadı.';

  @override
  String get errorAccountInOtherCustomer => 'Bu kişi başka bir müşteriye ait.';

  @override
  String get errorInvitationNotPending => 'Bu davet artık kullanılamaz.';

  @override
  String get errorInvitationOtherAddress =>
      'Bu davet başka bir e-posta adresi için.';

  @override
  String get jumpToNewest => 'En yeniye git';

  @override
  String get emojiButton => 'Emoji';

  @override
  String get errorContactsFull => 'Kişi listen dolu.';

  @override
  String get callIncomingVoice => 'Gelen sesli arama';

  @override
  String get callIncomingVideo => 'Gelen görüntülü arama';

  @override
  String get callGroupVoice => 'Grup sesli araması';

  @override
  String get callGroupVideo => 'Grup görüntülü araması';

  @override
  String get callRinging => 'Çalıyor…';

  @override
  String get callReconnecting => 'Yeniden bağlanıyor…';

  @override
  String get callAccept => 'Kabul et';

  @override
  String get callDecline => 'Reddet';

  @override
  String get callHangUp => 'Kapat';

  @override
  String get callLeave => 'Aramadan ayrıl';

  @override
  String get callMute => 'Sessize al';

  @override
  String get callUnmute => 'Sesi aç';

  @override
  String get callCamera => 'Kamera';

  @override
  String get callSwitchCamera => 'Kamerayı değiştir';

  @override
  String get callSpeaker => 'Hoparlör';

  @override
  String get callShareScreen => 'Ekranı paylaş';

  @override
  String get callStopShare => 'Paylaşımı durdur';

  @override
  String get callYouShare =>
      'Ekranını paylaşıyorsun. Aramadaki herkes görebilir.';

  @override
  String callSharesScreen(String name) {
    return '$name ekranını paylaşıyor';
  }

  @override
  String get callMinimise => 'Küçült';

  @override
  String get callReturn => 'Aramaya dön';

  @override
  String get callPeople => 'Katılımcılar';

  @override
  String get callYou => 'Sen';

  @override
  String get callMicOn => 'Mikrofon açık';

  @override
  String get callMicOff => 'Mikrofon kapalı';

  @override
  String callCameraPicture(String name) {
    return '$name videosu';
  }

  @override
  String callScreenPicture(String name) {
    return '$name ekranı';
  }

  @override
  String callPersonActions(String name) {
    return '$name için seçenekler';
  }

  @override
  String callMutePerson(String name) {
    return '$name adlı kişiyi sessize al';
  }

  @override
  String callStopCamera(String name) {
    return '$name adlı kişinin kamerasını kapat';
  }

  @override
  String callStopScreen(String name) {
    return '$name adlı kişinin ekran paylaşımını durdur';
  }

  @override
  String callRemovePerson(String name) {
    return '$name adlı kişiyi aramadan çıkar';
  }

  @override
  String callRemoveConfirm(String name) {
    return '$name aramadan çıkarılsın mı?';
  }

  @override
  String get callEndForAll => 'Aramayı herkes için bitir';

  @override
  String get callEndForAllConfirm => 'Arama herkes için bitirilsin mi?';

  @override
  String get callRecordingActive => 'Kayıt';

  @override
  String get callRecordedNotice =>
      'Bu arama kaydediliyor. Kayıtlara yalnızca kuruluş sahipleri erişebilir.';

  @override
  String get callRecordedTitle => 'Bu arama kaydediliyor';

  @override
  String get callContinue => 'Aramaya katıl';

  @override
  String get callRunning => 'Devam eden arama';

  @override
  String callPeopleCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count katılımcı',
    );
    return '$_temp0';
  }

  @override
  String get callJoin => 'Katıl';

  @override
  String get callOverEnded => 'Arama sona erdi';

  @override
  String get callOverRejected => 'Arama reddedildi';

  @override
  String get callOverNoAnswer => 'Yanıt yok';

  @override
  String get callOverElsewhere => 'Başka bir cihazda yanıtlandı';

  @override
  String get callOverFailed => 'Arama kesildi';

  @override
  String get callOverModerator => 'Arama herkes için sonlandırıldı';

  @override
  String get callOverRemoved => 'Aramadan çıkarıldın';

  @override
  String get callNoAnswerVoice => 'Sesli arama, yanıt yok';

  @override
  String get callNoAnswerVideo => 'Görüntülü arama, yanıt yok';

  @override
  String callStartAgain(String name) {
    return '$name kişisini tekrar ara';
  }

  @override
  String get callOngoingNotification => 'Devam eden arama';

  @override
  String get callChannel => 'Aramalar';

  @override
  String get messagesChannel => 'Mesajlar';

  @override
  String get pushTitle => 'Bildirimler';

  @override
  String get pushAskTitle => 'Bildirimler açılsın mı?';

  @override
  String get pushAskBody =>
      'Böylece uygulama kapalıyken de yeni mesaj ve aramalardan haberin olur. Bunlar Google veya Apple bildirim hizmetiyle iletilir.';

  @override
  String get pushAllow => 'Aç';

  @override
  String get pushLater => 'Şimdi değil';

  @override
  String get pushSwitchHint => 'Uygulama kapalıyken yeni mesaj ve aramalar';

  @override
  String get pushUnavailable => 'Bu uygulama için bildirimler kurulu değil.';

  @override
  String get pushDenied =>
      'Telefon bu uygulamanın bildirimlerini engelliyor. Telefon ayarlarından izin ver.';

  @override
  String get pushFailed => 'Bildirimler açılamadı. Daha sonra tekrar dene.';

  @override
  String get errorSecondStepRequired => 'Burada ikinci adım gerekli.';

  @override
  String get errorCustomerNameWrong => 'Ad müşteriyle eşleşmiyor.';

  @override
  String get errorCustomerDeleted => 'Bu müşteri silinmiş.';

  @override
  String get errorCustomerNotDeleted => 'Bu müşteri silinmemiş.';

  @override
  String get errorCustomerErased => 'Bu müşteri kalıcı olarak silinmiş.';

  @override
  String get errorSubscriptionEnded => 'Kuruluşunuzun aboneliği sona erdi.';

  @override
  String get errorFeatureNotInPlan => 'Planınız bunu içermiyor.';

  @override
  String get errorPlanNotFound => 'Bu plan yok.';

  @override
  String get errorPlanNameTaken => 'Bu adda bir plan zaten var.';

  @override
  String get errorPlanInUse => 'Bu plan kullanılıyor.';

  @override
  String get errorPlanIsDefault => 'Bu varsayılan plan.';

  @override
  String get errorPlanRetired => 'Bu plan artık sunulmuyor.';

  @override
  String get errorCustomerAbovePlan =>
      'Müşteri bu planın izin verdiğinden fazlasını kullanıyor.';

  @override
  String get errorPaymentNotFound => 'Bu ödeme yok.';

  @override
  String get errorPaymentNotNewest => 'Yalnızca en son ödeme kaldırılabilir.';

  @override
  String get secondStepSetupTitle => 'İkinci adımı kurun';

  @override
  String get secondStepSetupText =>
      'Kuruluşunuz girişte herkesten ikinci adım istiyor. Şifrenizi onaylayın, ardından devam etmek için kurun.';

  @override
  String get secondStepAgainText =>
      'Bu giriş ikinci adımınız olmadan yapıldı. Onunla yeniden giriş yapın.';

  @override
  String get secondStepSignInAgain => 'Yeniden giriş yap';

  @override
  String secondStepWorkIn(String name) {
    return '$name içinde çalış';
  }

  @override
  String get secondStepCardTitle => 'İki adımlı giriş';

  @override
  String get secondStepEnableText =>
      'Şifrenizi onaylayın. Ardından doğrulama uygulamanızı bağlayın.';

  @override
  String get secondStepIsOn => 'İkinci adım açık.';

  @override
  String get secondStepIsOff => 'İkinci adım kapalı.';

  @override
  String get secondStepTurnOn => 'Aç';

  @override
  String get secondStepTurnOff => 'Kapat';

  @override
  String get secondStepTurnOffText =>
      'Ardından giriş için yalnızca şifreniz yeterli olur.';

  @override
  String get secondStepNewCodes => 'Yeni kurtarma kodları';

  @override
  String get secondStepNewCodesText =>
      'Eski kurtarma kodlarınız artık çalışmaz.';

  @override
  String get secondStepKeyText =>
      'Bu anahtarı doğrulama uygulamanıza ekleyin. Ardından gösterdiği 6 haneyi girin.';

  @override
  String get secondStepCopyKey => 'Anahtarı kopyala';

  @override
  String get secondStepOpenApp => 'Doğrulama uygulamasını aç';

  @override
  String get secondStepNoApp =>
      'Doğrulama uygulaması bulunamadı. Bir tane kurun, sonra anahtarı ekleyin.';

  @override
  String get secondStepCodesTitle => 'Kurtarma kodlarınızı saklayın';

  @override
  String get secondStepCodesText =>
      'Bunlardan biriyle doğrulama uygulaması olmadan giriş yapabilirsiniz. Yalnızca şimdi gösterilir.';

  @override
  String get secondStepCodesSaved => 'Kaydettim';

  @override
  String get unknownPerson => 'Bilinmeyen kullanıcı';

  @override
  String get callsAll => 'Tümü';

  @override
  String get callsMissed => 'Cevapsız';

  @override
  String get callsNoneMissed => 'Cevapsız arama yok';

  @override
  String get readOnlyNotice =>
      'Plan sona erdi. Her şey okunabilir ama hiçbir şey değiştirilemez veya gönderilemez.';

  @override
  String get readOnlyHint =>
      'Mümkün değil: plan sona erdi, her şey salt okunur.';

  @override
  String planReminder(String date, String until) {
    return 'Ödenen süre $date tarihinde bitti. $until tarihinden itibaren her şey salt okunur olur.';
  }

  @override
  String get chatExport => 'Sohbeti dışa aktar';

  @override
  String get fileNoApp =>
      'Bu telefonda bu dosyayı açabilecek bir uygulama yok.';

  @override
  String get fileNotOpened => 'Dosya açılamadı.';

  @override
  String get messageNotSent => 'Gönderilemedi';

  @override
  String uploadPercent(int percent) {
    return '%$percent';
  }

  @override
  String removeContactConfirm(String name) {
    return '$name kişilerden kaldırılsın mı?';
  }

  @override
  String peopleSelected(int count) {
    return '$count seçildi';
  }

  @override
  String get signedOutPlain => 'Oturumunuz kapatıldı.';

  @override
  String get signedOutElsewhere => 'Başka bir cihazda oturum açtınız.';

  @override
  String get signedOutByAdmin => 'Bir yönetici oturumunuzu kapattı.';

  @override
  String get signedOutBlocked => 'Hesabınız engellendi.';

  @override
  String get signedOutMembership => 'Artık bu kuruluşun üyesi değilsiniz.';
}
