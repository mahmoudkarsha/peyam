import dayjs from 'dayjs';

/**
 * Kurmanji (Latin script) locale registered as "ku". dayjs only ships Sorani
 * (Arabic script) under "ku", which is the wrong dialect and script for this app.
 */
const kmr = {
  name: 'ku',
  weekdays: 'Yekşem_Duşem_Sêşem_Çarşem_Pêncşem_În_Şemî'.split('_'),
  weekdaysShort: 'Yek_Du_Sê_Çar_Pên_În_Şem'.split('_'),
  weekdaysMin: 'Ye_Du_Sê_Ça_Pê_În_Şe'.split('_'),
  months: 'Kanûna paşîn_Sibat_Adar_Nîsan_Gulan_Hezîran_Tîrmeh_Tebax_Îlon_Çiriya pêşîn_Çiriya paşîn_Kanûna pêşîn'.split('_'),
  monthsShort: 'Kan_Sib_Ada_Nîs_Gul_Hez_Tîr_Teb_Îlo_Çpê_Çpa_Kpê'.split('_'),
  weekStart: 1,
  ordinal: (n: number) => `${n}.`,
  formats: {
    LT: 'HH:mm',
    LTS: 'HH:mm:ss',
    L: 'DD.MM.YYYY',
    LL: 'D MMMM YYYY',
    LLL: 'D MMMM YYYY HH:mm',
    LLLL: 'dddd, D MMMM YYYY HH:mm',
  },
  relativeTime: {
    future: 'di %s de',
    past: 'berî %s',
    s: 'çend çirkan',
    m: 'deqeyekê',
    mm: '%d deqeyan',
    h: 'saetekê',
    hh: '%d saetan',
    d: 'rojekê',
    dd: '%d rojan',
    M: 'mehekê',
    MM: '%d mehan',
    y: 'salekê',
    yy: '%d salan',
  },
};

dayjs.locale(kmr as unknown as ILocale, undefined, true);
