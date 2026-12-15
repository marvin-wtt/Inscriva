import type {
  EventDataTag,
  PaymentTotalMode,
  GroupCountryMatch,
} from '@inscriva/common/form';
import privacyCs from '@/i18n/cs-CZ/privacy';
import privacyDe from '@/i18n/de-DE/privacy';
import privacyEn from '@/i18n/en-US/privacy';
import privacyFr from '@/i18n/fr-FR/privacy';
import privacyPl from '@/i18n/pl-PL/privacy';

type QtKey =
  'address' | 'country' | 'date_of_birth' | 'role' | 'language_skills';
type PropertyKey =
  | 'showPaymentTotal'
  | 'eventDataType'
  | 'groupCountryMatch'
  | 'languages'
  | 'price'
  | 'privacyCategory'
  | 'privacyConsent'
  | 'privacyConsentPurpose'
  | 'privacyConsentFor'
  | 'keepAsProof';

type LocaleSection = {
  qt: Record<QtKey, string>;
  toolboxCategories: { registration: string };
  // Property grid tabs, looked up by the creator as `pe.tabs.<category>`.
  pe: { tabs: { registration: string } };
  p: Record<PropertyKey, string>;
  pehelp: Record<PropertyKey, string>;
  // Property values, looked up by the creator as `pv.<property>.<value>`.
  pv: {
    showPaymentTotal: Record<PaymentTotalMode, string>;
    groupCountryMatch: Record<GroupCountryMatch, string>;
    // The catalogue's own labels, so a tag reads as it does in the notice.
    privacyCategory: Record<string, string>;
    privacyConsentPurpose: Record<string, string>;
    privacyConsentFor: Record<string, string>;
    eventDataType: Record<EventDataTag, string>;
  };
};

type LocaleKey = 'de' | 'en' | 'fr' | 'pl' | 'cs';

export const surveyCreatorCustomLocaleConfig: Record<LocaleKey, LocaleSection> =
  {
    de: {
      qt: {
        address: 'Adresse',
        country: 'Land',
        date_of_birth: 'Geburtsdatum',
        role: 'Rolle',
        language_skills: 'Sprachkenntnisse',
      },
      toolboxCategories: {
        registration: 'Anmeldung',
      },
      pe: { tabs: { registration: 'Anmeldung' } },
      p: {
        privacyCategory: 'Datenschutz-Kategorie',
        privacyConsent: 'Datenschutz-Einwilligung',
        privacyConsentPurpose: 'Zweck der Einwilligung',
        privacyConsentFor: 'Gilt für sensible Angaben',
        keepAsProof: 'Als Nachweis speichern',
        eventDataType: 'Daten-Tag',
        groupCountryMatch: 'Abgleich mit der Gruppe',
        languages: 'Sprachen',
        price: 'Preis',
        showPaymentTotal: 'Gesamtbetrag',
      },
      pehelp: {
        privacyCategory:
          'Welche Art personenbezogener Daten diese Frage erhebt, wie in den Datenschutzinformationen aufgeführt. Fragen zu Gesundheit (einschließlich Medikamenten), Allergien, Behinderung oder Religion brauchen eine Rechtsgrundlage, meist eine Einwilligungsfrage. Nur so markierte Fragen werden als sensibel behandelt – die Plattform erkennt sensible Angaben nicht von selbst. Prüfe auch Freitextfelder.',
        privacyConsent:
          'Macht diese Frage zu einer Einwilligung nach Datenschutzrecht, z. B. für Fotos, den Newsletter oder Gesundheitsdaten. Nicht für das Akzeptieren von Regeln oder Bedingungen: Dafür reicht „Als Nachweis speichern“.',
        privacyConsentPurpose:
          'Wofür diese Einwilligung eingeholt wird, wie in den Datenschutzinformationen aufgeführt. Beim Newsletter-Versand können Anmeldungen, die zustimmen, in einen Newsletter übernommen werden.',
        privacyConsentFor:
          'Die sensiblen Daten, für die diese Einwilligung gilt. Leer lassen, außer die Einwilligung betrifft Gesundheit, Allergien, Behinderung oder Religion. Fragen mit diesen Kategorien können erst beantwortet werden, wenn sie erteilt ist.',
        keepAsProof:
          'Speichert den Text dieser Frage und die Antwort genau so, wie sie angezeigt wurden, mit jeder Anmeldung. Gedacht für Erlaubnisse und Erklärungen. Ja/Nein-Fragen lassen sich dann als Datenschutz-Einwilligung markieren. Wird mit der Anmeldung gelöscht. Der Text darf keine Antworten zu sensiblen Daten einfügen, z. B. {medication}.',
        showPaymentTotal:
          'Wann das Formular den Gesamtbetrag auf der letzten Seite über dem Absende-Button zeigt. ' +
          'Wenn nicht null: nur, wenn die Anmeldung etwas kostet. ' +
          'Immer: auch 0,00 € bei einer kostenlosen Anmeldung. ' +
          'Nie: bei kostenpflichtigen Veranstaltungen nur, wenn du den Preis anderswo im Formular nennst.',
        eventDataType:
          'Wähle aus, welche Art von Daten die Person eingibt. ' +
          'Die Informationen werden dem Dienst unabhängig vom Feldnamen zur Verfügung gestellt. ' +
          '„Beeinflusst den Preis“ gibt den Antworten einen Preis.',
        price:
          'Wird zum Preis der Veranstaltung addiert, solange die Antwort gewählt und sichtbar ist. Ein negativer Betrag ist ein Rabatt.',
        languages:
          'Die Sprachen, nach denen gefragt wird, in dieser Reihenfolge. Beim Hinzufügen sind es die Sprachen der Gruppen; spätere Gruppen kommen nicht von selbst hinzu.',
        groupCountryMatch:
          'Wie sich das Land zur gewählten Gruppe verhält. ' +
          'Streng: das Land der Gruppe, nicht änderbar. ' +
          'Warnen: vorausgefüllt und änderbar, mit Hinweis bei Abweichung. ' +
          'Frei: ohne Vorgabe. Bei einer Adresse gilt es für ihr Land.',
      },
      pv: {
        privacyCategory: privacyDe.dataCategory,
        privacyConsentPurpose: privacyDe.purpose,
        privacyConsentFor: privacyDe.dataCategory,
        eventDataType: {
          first_name: 'Vorname',
          last_name: 'Nachname',
          name: 'Name',
          email: 'E-Mail (Kontakt)',
          phone: 'Telefonnummer (Kontakt)',
          address: 'Adresse',
          street: 'Straße & Hausnummer',
          zip_code: 'Postleitzahl',
          city: 'Ort',
          country: 'Land',
          date_of_birth: 'Geburtsdatum',
          gender: 'Geschlecht',
          role: 'Rolle',
          language_skills: 'Sprachkenntnisse',
          roommate_wish: 'Zimmerwunsch',
          payment_amount: 'Beeinflusst den Preis',
        },
        showPaymentTotal: {
          nonZero: 'Wenn nicht null',
          always: 'Immer',
          never: 'Nie',
        },
        groupCountryMatch: {
          strict: 'Streng – Land der Gruppe',
          warn: 'Warnen bei Abweichung',
          free: 'Frei',
        },
      },
    },

    en: {
      qt: {
        address: 'Address',
        country: 'Country',
        date_of_birth: 'Date of birth',
        role: 'Role',
        language_skills: 'Language skills',
      },
      toolboxCategories: {
        registration: 'Registration',
      },
      pe: { tabs: { registration: 'Registration' } },
      p: {
        privacyCategory: 'Privacy category',
        privacyConsent: 'Privacy consent',
        privacyConsentPurpose: 'Consent purpose',
        privacyConsentFor: 'Covers sensitive answers',
        keepAsProof: 'Keep as proof',
        eventDataType: 'Data Tag',
        groupCountryMatch: 'Match with group',
        languages: 'Languages',
        price: 'Price',
        showPaymentTotal: 'Total amount',
      },
      pehelp: {
        privacyCategory:
          'What kind of personal data this question collects, as listed in the privacy information. Questions about health (including medication), allergies, disability or religion need a legal basis, usually a consent question. Only questions marked here are treated as sensitive – the platform does not detect sensitive answers by itself. Check free-text fields too.',
        privacyConsent:
          'Makes this question a consent under data protection law, such as to photos, the newsletter or health data. Not for accepting rules or terms: Keep as proof alone covers those.',
        privacyConsentPurpose:
          'What this consent is asked for, as listed in the privacy information. For the newsletter, registrations that agree can be imported into a newsletter.',
        privacyConsentFor:
          'The sensitive data this consent covers. Leave empty unless the consent is about health, allergies, disability or religion. Questions tagged with these categories can only be answered once it is given.',
        keepAsProof:
          "Stores this question's text and answer, exactly as shown, with each registration. Use it for permissions and declarations. Yes/no questions can then be marked as a privacy consent. Deleted with the registration. The text must not fill in answers to sensitive questions, such as {medication}.",
        showPaymentTotal:
          'When the form shows the total on its last page, above the submit button. ' +
          'When not zero: only if the registration costs something. ' +
          'Always: also 0.00 for a free registration. ' +
          'Never: for a paid event, only if the form states the price elsewhere.',
        eventDataType:
          'Select what type of data the user enters. ' +
          'The information is made available to the service regardless of the field name. ' +
          '"Affects the price" gives the answers a price.',
        price:
          'Added to the event price while this answer is selected and shown. A negative amount is a discount.',
        languages:
          'The languages asked about, in this order. When added, they are the languages of the groups; groups added later are not added by themselves.',
        groupCountryMatch:
          'How the country relates to the chosen group. ' +
          "Strict: the group's country, read-only. " +
          'Warn: prefilled and editable, with a notice when it differs. ' +
          'Free: no default. On an address, applies to its country.',
      },
      pv: {
        privacyCategory: privacyEn.dataCategory,
        privacyConsentPurpose: privacyEn.purpose,
        privacyConsentFor: privacyEn.dataCategory,
        eventDataType: {
          first_name: 'First name',
          last_name: 'Last name',
          name: 'Name',
          email: 'Email (contact)',
          phone: 'Phone number (contact)',
          address: 'Address',
          street: 'Street & number',
          zip_code: 'Zip code',
          city: 'City',
          country: 'Country',
          date_of_birth: 'Date of birth',
          gender: 'Gender',
          role: 'Role',
          language_skills: 'Language skills',
          roommate_wish: 'Roommate wish',
          payment_amount: 'Affects the price',
        },
        showPaymentTotal: {
          nonZero: 'When not zero',
          always: 'Always',
          never: 'Never',
        },
        groupCountryMatch: {
          strict: "Strict – group's country",
          warn: 'Warn when different',
          free: 'Free',
        },
      },
    },
    fr: {
      qt: {
        address: 'Adresse',
        country: 'Pays',
        date_of_birth: 'Date de naissance',
        role: 'Rôle',
        language_skills: 'Compétences linguistiques',
      },
      toolboxCategories: {
        registration: 'Inscription',
      },
      pe: { tabs: { registration: 'Inscription' } },
      p: {
        privacyCategory: 'Catégorie de données personnelles',
        privacyConsent: 'Consentement (données personnelles)',
        privacyConsentPurpose: 'Finalité du consentement',
        privacyConsentFor: 'Couvre les réponses sensibles',
        keepAsProof: 'Conserver comme preuve',
        eventDataType: 'Étiquette de données',
        groupCountryMatch: 'Correspondance avec le groupe',
        languages: 'Langues',
        price: 'Prix',
        showPaymentTotal: 'Montant total',
      },
      pehelp: {
        privacyCategory:
          'Le type de données personnelles que cette question collecte, tel que décrit dans les informations sur la protection des données. Les questions sur la santé (y compris les médicaments), les allergies, le handicap ou la religion nécessitent une base légale, le plus souvent une question de consentement. Seules les questions marquées ici sont traitées comme sensibles : la plateforme ne détecte pas d’elle-même les données sensibles. Vérifie aussi les champs de texte libre.',
        privacyConsent:
          'Fait de cette question un consentement au sens de la protection des données, par exemple pour des photos, la newsletter ou des données de santé. Pas pour accepter un règlement ou des conditions : « Conserver comme preuve » suffit.',
        privacyConsentPurpose:
          'Ce pour quoi ce consentement est demandé, tel que décrit dans les informations sur la protection des données. Pour la newsletter, les inscriptions qui acceptent peuvent être importées dans une newsletter.',
        privacyConsentFor:
          'Les données sensibles couvertes par ce consentement. Laisse vide, sauf si le consentement porte sur la santé, les allergies, le handicap ou la religion. Les questions de ces catégories ne peuvent recevoir de réponse qu’une fois qu’il est donné.',
        keepAsProof:
          "Enregistre le texte de cette question et la réponse, exactement comme affichés, avec chaque inscription. À utiliser pour les autorisations et les déclarations. Les questions oui/non peuvent alors être marquées comme consentement (données personnelles). Supprimé avec l'inscription. Le texte ne doit pas insérer de réponses à des questions sensibles, comme {medication}.",
        showPaymentTotal:
          "Quand le formulaire affiche le montant total sur sa dernière page, au-dessus du bouton d'envoi. " +
          "Si non nul : seulement si l'inscription coûte quelque chose. " +
          'Toujours : aussi 0,00 pour une inscription gratuite. ' +
          'Jamais : pour un événement payant, seulement si le formulaire indique le prix ailleurs.',
        eventDataType:
          'Sélectionnez le type de données que l’utilisateur saisit. ' +
          'Les informations sont mises à la disposition du service indépendamment du nom du champ. ' +
          '« Modifie le prix » donne un prix aux réponses.',
        price:
          "Ajouté au prix de l'événement tant que cette réponse est choisie et affichée. Un montant négatif est une réduction.",
        languages:
          'Les langues demandées, dans cet ordre. À l’ajout, ce sont les langues des groupes ; les groupes ajoutés plus tard ne s’ajoutent pas d’eux-mêmes.',
        groupCountryMatch:
          'Comment le pays se rapporte au groupe choisi. ' +
          'Strict : le pays du groupe, non modifiable. ' +
          'Avertir : prérempli et modifiable, avec un avis en cas de différence. ' +
          'Libre : sans valeur par défaut. Sur une adresse, s’applique à son pays.',
      },
      pv: {
        privacyCategory: privacyFr.dataCategory,
        privacyConsentPurpose: privacyFr.purpose,
        privacyConsentFor: privacyFr.dataCategory,
        eventDataType: {
          first_name: 'Prénom',
          last_name: 'Nom de famille',
          name: 'Nom',
          email: 'E-mail (contact)',
          phone: 'Numéro de téléphone (contact)',
          address: 'Adresse',
          street: 'Rue & numéro',
          zip_code: 'Code postal',
          city: 'Ville',
          country: 'Pays',
          date_of_birth: 'Date de naissance',
          gender: 'Sexe',
          role: 'Rôle',
          language_skills: 'Compétences linguistiques',
          roommate_wish: 'Souhait de chambre',
          payment_amount: 'Modifie le prix',
        },
        showPaymentTotal: {
          nonZero: 'Si non nul',
          always: 'Toujours',
          never: 'Jamais',
        },
        groupCountryMatch: {
          strict: 'Strict – pays du groupe',
          warn: 'Avertir en cas de différence',
          free: 'Libre',
        },
      },
    },

    pl: {
      qt: {
        address: 'Adres',
        country: 'Kraj',
        date_of_birth: 'Data urodzenia',
        role: 'Rola',
        language_skills: 'Znajomość języków',
      },
      toolboxCategories: {
        registration: 'Rejestracja',
      },
      pe: { tabs: { registration: 'Zgłoszenie' } },
      p: {
        privacyCategory: 'Kategoria danych osobowych',
        privacyConsent: 'Zgoda (ochrona danych)',
        privacyConsentPurpose: 'Cel zgody',
        privacyConsentFor: 'Obejmuje dane wrażliwe',
        keepAsProof: 'Zachowaj jako dowód',
        eventDataType: 'Tag danych',
        groupCountryMatch: 'Zgodność z grupą',
        languages: 'Języki',
        price: 'Cena',
        showPaymentTotal: 'Kwota całkowita',
      },
      pehelp: {
        privacyCategory:
          'Jakiego rodzaju dane osobowe zbiera to pytanie, zgodnie z informacjami o ochronie danych. Pytania o zdrowie (w tym leki), alergie, niepełnosprawność lub religię wymagają podstawy prawnej, zwykle pytania o zgodę. Tylko oznaczone tu pytania są traktowane jako wrażliwe – platforma sama nie wykrywa danych wrażliwych. Sprawdź też pola tekstowe.',
        privacyConsent:
          'Czyni to pytanie zgodą w rozumieniu przepisów o ochronie danych, np. na zdjęcia, newsletter lub dane o zdrowiu. Nie do akceptacji regulaminu lub warunków: wystarczy „Zachowaj jako dowód”.',
        privacyConsentPurpose:
          'W jakim celu prosisz o tę zgodę, zgodnie z informacjami o ochronie danych. W przypadku newslettera zgłoszenia, które wyrażą zgodę, można zaimportować do newslettera.',
        privacyConsentFor:
          'Dane wrażliwe, których dotyczy ta zgoda. Zostaw puste, chyba że zgoda dotyczy zdrowia, alergii, niepełnosprawności lub religii. Na pytania z tych kategorii można odpowiedzieć dopiero po jej udzieleniu.',
        keepAsProof:
          'Zapisuje treść tego pytania i odpowiedź, dokładnie tak, jak zostały wyświetlone, przy każdym zgłoszeniu. Do zgód rodziców i oświadczeń. Pytania tak/nie można wtedy oznaczyć jako zgodę (ochrona danych). Usuwane razem ze zgłoszeniem. Tekst nie może wstawiać odpowiedzi na pytania wrażliwe, np. {medication}.',
        showPaymentTotal:
          'Kiedy formularz pokazuje kwotę całkowitą na ostatniej stronie, nad przyciskiem wysyłania. ' +
          'Gdy niezerowa: tylko jeśli rejestracja coś kosztuje. ' +
          'Zawsze: także 0,00 przy bezpłatnej rejestracji. ' +
          'Nigdy: przy płatnym wydarzeniu tylko wtedy, gdy formularz podaje cenę w innym miejscu.',
        eventDataType:
          'Wybierz, jaki typ danych wprowadza użytkownik. ' +
          'Informacje są przekazywane do usługi niezależnie od nazwy pola. ' +
          '„Wpływa na cenę” nadaje odpowiedziom cenę.',
        price:
          'Dodawana do ceny wydarzenia, dopóki ta odpowiedź jest wybrana i widoczna. Kwota ujemna oznacza zniżkę.',
        languages:
          'Języki, o które pytamy, w tej kolejności. Przy dodaniu są to języki grup; grupy dodane później nie są dodawane automatycznie.',
        groupCountryMatch:
          'Jak kraj odnosi się do wybranej grupy. ' +
          'Ścisły: kraj grupy, bez możliwości zmiany. ' +
          'Ostrzeżenie: wstępnie wypełniony i edytowalny, z informacją przy różnicy. ' +
          'Dowolny: bez wartości domyślnej. W adresie dotyczy jej kraju.',
      },
      pv: {
        privacyCategory: privacyPl.dataCategory,
        privacyConsentPurpose: privacyPl.purpose,
        privacyConsentFor: privacyPl.dataCategory,
        eventDataType: {
          first_name: 'Imię',
          last_name: 'Nazwisko',
          name: 'Imię i nazwisko',
          email: 'E-mail (kontakt)',
          phone: 'Numer telefonu (kontakt)',
          address: 'Adres',
          street: 'Ulica i numer domu',
          zip_code: 'Kod pocztowy',
          city: 'Miejscowość',
          country: 'Kraj',
          date_of_birth: 'Data urodzenia',
          gender: 'Płeć',
          role: 'Rola',
          language_skills: 'Znajomość języków',
          roommate_wish: 'Życzenie dotyczące pokoju',
          payment_amount: 'Wpływa na cenę',
        },
        showPaymentTotal: {
          nonZero: 'Gdy niezerowa',
          always: 'Zawsze',
          never: 'Nigdy',
        },
        groupCountryMatch: {
          strict: 'Ścisły – kraj grupy',
          warn: 'Ostrzegaj przy różnicy',
          free: 'Dowolny',
        },
      },
    },

    cs: {
      qt: {
        address: 'Adresa',
        country: 'Země',
        date_of_birth: 'Datum narození',
        role: 'Role',
        language_skills: 'Jazykové znalosti',
      },
      toolboxCategories: {
        registration: 'Registrace',
      },
      pe: { tabs: { registration: 'Přihláška' } },
      p: {
        privacyCategory: 'Kategorie osobních údajů',
        privacyConsent: 'Souhlas (ochrana údajů)',
        privacyConsentPurpose: 'Účel souhlasu',
        privacyConsentFor: 'Pokrývá citlivé odpovědi',
        keepAsProof: 'Uložit jako doklad',
        eventDataType: 'Datový štítek',
        groupCountryMatch: 'Shoda se skupinou',
        languages: 'Jazyky',
        price: 'Cena',
        showPaymentTotal: 'Celková částka',
      },
      pehelp: {
        privacyCategory:
          'Jaký druh osobních údajů tato otázka shromažďuje, jak je uvedeno v informacích o ochraně údajů. Otázky na zdraví (včetně léků), alergie, zdravotní postižení nebo náboženství potřebují právní základ, obvykle otázku na souhlas. Jako citlivé se zachází jen s takto označenými otázkami – platforma citlivé údaje sama nerozpozná. Zkontroluj i pole pro volný text.',
        privacyConsent:
          'Z této otázky udělá souhlas podle práva na ochranu osobních údajů, např. s fotkami, newsletterem nebo zdravotními údaji. Ne pro přijetí pravidel či podmínek: na to stačí „Uložit jako doklad“.',
        privacyConsentPurpose:
          'K čemu se tento souhlas vyžaduje, jak je uvedeno v informacích o ochraně osobních údajů. U newsletteru lze přihlášky, které souhlasí, importovat do newsletteru.',
        privacyConsentFor:
          'Citlivé údaje, na které se tento souhlas vztahuje. Nech prázdné, pokud se souhlas netýká zdraví, alergií, zdravotního postižení nebo náboženství. Na otázky s těmito kategoriemi lze odpovědět až po jeho udělení.',
        keepAsProof:
          'Uloží text této otázky a odpověď přesně tak, jak byly zobrazeny, s každou přihláškou. Pro povolení a prohlášení. Otázky ano/ne pak lze označit jako souhlas (ochrana údajů). Smaže se spolu s přihláškou. Text nesmí vkládat odpovědi na citlivé otázky, např. {medication}.',
        showPaymentTotal:
          'Kdy formulář ukazuje celkovou částku na poslední stránce nad tlačítkem odeslání. ' +
          'Když není nulová: jen pokud registrace něco stojí. ' +
          'Vždy: i 0,00 u bezplatné registrace. ' +
          'Nikdy: u placené akce jen tehdy, když formulář uvádí cenu jinde.',
        eventDataType:
          'Vyberte, jaký typ dat uživatel zadává. ' +
          'Informace jsou službě k dispozici nezávisle na názvu pole. ' +
          '„Ovlivňuje cenu“ dává odpovědím cenu.',
        price:
          'Připočítá se k ceně akce, dokud je tato odpověď vybraná a zobrazená. Záporná částka je sleva.',
        languages:
          'Jazyky, na které se ptáme, v tomto pořadí. Při přidání jsou to jazyky skupin; skupiny přidané později se nepřidají samy.',
        groupCountryMatch:
          'Jak se země vztahuje ke zvolené skupině. ' +
          'Přísný: země skupiny, nelze změnit. ' +
          'Upozornit: předvyplněno a upravitelné, s upozorněním při rozdílu. ' +
          'Volný: bez výchozí hodnoty. U adresy platí pro její zemi.',
      },
      pv: {
        privacyCategory: privacyCs.dataCategory,
        privacyConsentPurpose: privacyCs.purpose,
        privacyConsentFor: privacyCs.dataCategory,
        eventDataType: {
          first_name: 'Jméno',
          last_name: 'Příjmení',
          name: 'Celé jméno',
          email: 'E-mail (kontakt)',
          phone: 'Telefonní číslo (kontakt)',
          address: 'Adresa',
          street: 'Ulice a číslo domu',
          zip_code: 'PSČ',
          city: 'Obec',
          country: 'Země',
          date_of_birth: 'Datum narození',
          gender: 'Pohlaví',
          role: 'Role',
          language_skills: 'Jazykové znalosti',
          roommate_wish: 'Přání spolubydlícího',
          payment_amount: 'Ovlivňuje cenu',
        },
        showPaymentTotal: {
          nonZero: 'Když není nulová',
          always: 'Vždy',
          never: 'Nikdy',
        },
        groupCountryMatch: {
          strict: 'Přísný – země skupiny',
          warn: 'Upozornit při rozdílu',
          free: 'Volný',
        },
      },
    },
  };
