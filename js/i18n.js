/*
 * Pantry — translations and language helpers.
 *
 * The app currently ships with Dutch, English, and German. All user-facing
 * text lives in this file so adding another language later only means adding
 * another dictionary and a LANGUAGES entry.
 */

export const LANGUAGES = [
  { code: "nl", nativeName: "Nederlands", speech: "nl-NL", locale: "nl-NL" },
  { code: "en", nativeName: "English", speech: "en-US", locale: "en-US" },
  { code: "de", nativeName: "Deutsch", speech: "de-DE", locale: "de-DE" }
];

const LANGUAGE_LABELS = {
  nl: { nl: "Nederlands", en: "Engels", de: "Duits" },
  en: { nl: "Dutch", en: "English", de: "German" },
  de: { nl: "Niederländisch", en: "Englisch", de: "Deutsch" }
};

const VOICE_COMMANDS = {
  nl: ["volgende", "verder", "ga door", "klaar"],
  en: ["next", "continue", "forward", "done"],
  de: ["weiter", "nächste", "fortfahren", "fertig",]
};

const BACK_COMMANDS = {
  nl: ["vorige", "terug", "ga terug"],
  en: ["back", "previous", "go back"],
  de: ["zurück", "vorher", "gehe zurück"]
};

export function getBackCommands(language = current) {
  return BACK_COMMANDS[normalizeLanguage(language)] || BACK_COMMANDS.en;
}

/* -------------------------------------------------------------------------
 * Strings
 * ---------------------------------------------------------------------- */

const STRINGS = {
  nl: {
    common: {
      back: "Terug",
      close: "Sluiten",
      cancel: "Annuleren",
      save: "Opslaan",
      add: "Toevoegen",
      edit: "Bewerken",
      delete: "Verwijderen",
      next: "Volgende",
      done: "Klaar",
      all: "Alles",
      error: "Er ging iets mis.",
      offline: "Je bent offline. Je ziet de laatst bewaarde gegevens.",
      savedLocally: "Lokaal bewaard. We proberen het later opnieuw.",
      sessionExpired: "Je sessie is verlopen.",
      reauthenticate: "Opnieuw inloggen"
    },
    categories: {
      breakfast: "Ontbijt",
      lunch: "Lunch",
      dinner: "Diner",
      snack: "Snack",
      dessert: "Dessert",
      notSorted: "Niet gesorteerd"
    },
    subcategories: {
      meat: "Vlees",
      fish: "Vis",
      vegetarian: "Vegetarisch",
      vegan: "Vegan",
      sweet: "Zoet",
      savory: "Hartig"
    },
    nav: {
      cooking: "Koken",
      shopping: "Boodschappen",
      brainstorm: "Brainstormen",
      settings: "Instellingen",
      main: "Hoofdnavigatie"
    },
    splash: {
      configMissing: "Google-inloggen is niet ingesteld. Je kunt Pantry lokaal gebruiken. Vul voor Drive een Google Client ID in config.js in.",
      gisUnavailable: "Google-inloggen kon niet worden geladen. Controleer je internetverbinding en herlaad de pagina."
    },
    language: {
      title: "Kies je taal",
      detected: "Gedetecteerd via je browser: {language}.",
      detectedUnknown: "We konden je browsertaal niet lezen. Kies een taal.",
      label: "Taal",
      hint: "De app is beschikbaar in het Nederlands, Duits en Engels.",
      continue: "Doorgaan"
    },
    welcome: {
      title: "Welkom bij Pantry",
      text: "Kies waar je wilt beginnen. Je kunt later altijd van tab wisselen.",
      skipTutorial: "Rondleiding overslaan",
      cookingTitle: "Koken",
      cookingText: "Bekijk, zoek en voeg recepten toe.",
      shoppingTitle: "Boodschappen",
      shoppingText: "Maak straks lijsten per recept.",
      brainstormTitle: "Brainstormen",
      brainstormText: "Maak een prompt voor je AI-chat of laat Google een recept voorstellen."
    },
    tutorial: {
      step1Title: "Koken",
      step1Text: "Zoek op titel of ingrediënt, filter met categorieën en voeg je eigen recepten toe.",
      step2Title: "Porties",
      step2Text: "Open een recept en pas bovenaan het aantal personen aan. De hoeveelheden worden meteen bijgewerkt.",
      step3Title: "Kookmodus",
      step3Text: "Zet de kookmodus aan voor een stap-voor-stap weergave. Tik of zeg ‘volgende’ of ‘terug’",
      step4Title: "Lokaal of in Drive",
      step4Text: "Je recepten staan in deze browser. Log in via instellingen om ze ook in de map Pantry App in je Google Drive te bewaren. Er zijn geen foto’s. Ingebouwde AI in Brainstorm stuurt je antwoorden via een Pantry-server naar Google.",
      skip: "Overslaan",
      back: "Terug",
      next: "Volgende",
      done: "Aan de slag",
      counter: "{current} van {total}"
    },
    cooking: {
      title: "Koken",
      searchPlaceholder: "Zoek op titel of ingrediënt",
      searchClear: "Zoekopdracht wissen",
      addRecipe: "Recept toevoegen",
      useBrainstorm: "Gebruik Brainstorm",
      pasteRecipe: "Recept plakken",
      pasteRecipeLabel: "Geplakt recept",
      pasteRecipePlaceholder: "Plak hier het recept, beginnend met ‘Title:’.",
      clearPaste: "Wissen",
      uploadPicture: "Foto uploaden",
      editCategories: "Categorieën bewerken",
      editMenuTitle: "Wat wil je bewerken?",
      editSubcategories: "Subcategorieën bewerken",
      editRecipes: "Recepten bewerken",
      noRecipesTitle: "Nog geen recepten",
      noRecipesText: "Voeg je eerste recept toe en begin met koken.",
      noResultsTitle: "Geen recepten gevonden",
      noResultsText: "Probeer een andere zoekterm of categorie.",
      addFirst: "Eerste recept toevoegen",
      noIngredients: "Geen ingrediënten",
      noSteps: "Geen bereidingswijze",
      categoriesTitle: "Categorieën",
      categoriesHint: "Voeg categorieën toe, hernoem ze of verwijder ze. Een categorie die in gebruik is, kan niet worden verwijderd.",
      newCategoryPlaceholder: "Nieuwe categorie",
      categoryEmpty: "Vul een categorienaam in.",
      categoryDuplicate: "Deze categorie bestaat al.",
      categoryInUse: "Deze categorie wordt gebruikt door {count} recept(en).",
      categoryLast: "Er moet minimaal één categorie blijven.",
      categoryAdded: "Categorie toegevoegd.",
      categoryRenamed: "Categorie hernoemd.",
      categoryDeleted: "Categorie verwijderd.",
      restoreDefaults: "Standaardcategorieën herstellen",
      defaultsRestored: "Standaardcategorieën toegevoegd.",
      defaultsPresent: "De standaardcategorieën staan al in de lijst.",
      subcategoriesTitle: "Subcategorieën",
      addSubcategory: "Subcategorie toevoegen",
      subcategoryPlaceholder: "Nieuwe subcategorie",
      subcategoryAdded: "Subcategorie toegevoegd.",
      subcategoryDuplicate: "Deze subcategorie bestaat al.",
      subcategoryEmpty: "Vul een naam voor de subcategorie in.",
      subcategoryLabel: "Subcategorie",
      noSubcategory: "Geen",
      subcategoriesHint: "Kies een categorie om de subcategorieën te beheren. Hernoemen of verwijderen past ook de recepten aan die ze gebruiken.",
      subcategoryNameLabel: "Naam",
      renameSubcategory: "Subcategorie hernoemen",
      deleteSubcategory: "Subcategorie verwijderen",
      deleteSubcategoryTitle: "Subcategorie verwijderen?",
      deleteSubcategoryText: "‘{name}’ wordt verwijderd. Recepten die deze subcategorie gebruiken, krijgen geen subcategorie.",
      subcategoryRenamed: "Subcategorie hernoemd.",
      subcategoryDeleted: "Subcategorie verwijderd.",
      noSubcategories: "Nog geen subcategorieën.",
      categoryNameLabel: "Naam",
      renameCategory: "Categorie hernoemen",
      deleteCategory: "Categorie verwijderen",
      deleteCategoryTitle: "Categorie verwijderen?",
      deleteCategoryText: "‘{name}’ wordt verwijderd.",
      clearFilters: "Filters wissen",
      selectAllVisible: "Alles zichtbaar selecteren",
      deselectAllVisible: "Alles zichtbaar deselecteren",
      selectedCount: "{count} geselecteerd",
      editCategory: "Categorie bewerken",
      editSubcategory: "Subcategorie bewerken",
      exportSelected: "Exporteren",
      shareRecipe: "Recept delen",
      shareAsText: "Delen als tekst",
      exportRecipe: "Exporteren als ZIP",
      shareCopied: "Recept gekopieerd.",
      shareFailed: "Delen is niet gelukt.",
      deleteRecipesTitle: "Recepten verwijderen?",
      deleteRecipesText: "{count} recept(en) worden definitief verwijderd.",
      recipesDeleted: "{count} recept(en) verwijderd.",
      recipesUpdated: "{count} recept(en) bijgewerkt.",
      nothingToCook: "Dit recept heeft nog geen ingrediënten of stappen om te tonen.",
      deleteRecipeTitle: "Recept verwijderen?",
      deleteRecipeText: "‘{title}’ wordt definitief verwijderd.",
      recipeDeleted: "Recept verwijderd.",
      recipeSaved: "Recept opgeslagen.",
      recipeUpdated: "Recept bijgewerkt.",
      newRecipe: "Nieuw recept",
      editRecipe: "Recept bewerken",
      titleLabel: "Titel",
      titlePlaceholder: "Bijv. Pastasaus",
      categoryLabel: "Categorie",
      ingredientsLabel: "Ingrediënten",
      ingredientsHint: "Eén ingrediënt per regel. Getallen aan het begin worden geschaald.",
      ingredientsPlaceholder: "2 uien\n1 blik tomaten\nzout naar smaak",
      stepsLabel: "Bereidingswijze",
      stepsHint: "Eén stap per regel.",
      stepsPlaceholder: "Snipper de ui.\nKook de pasta.\nMeng alles.",
      titleRequired: "Vul een titel in.",
      categoryRequired: "Kies een categorie.",
      saveRecipe: "Recept opslaan",
      backToList: "Terug naar recepten",
      ingredientsTitle: "Ingrediënten",
      ingredientsBarAria: "Ingrediënten tonen",
      ingredientsBarLabel: "Ingrediënten · {name}",
      ingredientsBarMore: "+{count}",
      ingredientsBarFallback: "Ingrediënten ({count})",
      ingredientsFullscreen: "Volledig scherm",
      ingredientsClose: "Sluiten",
      stepsTitle: "Bereidingswijze",
      servingsLabel: "Porties",
      servingsOne: "1 persoon",
      servingsOther: "{count} personen",
      decreaseServings: "Minder porties",
      increaseServings: "Meer porties",
      servingsHint: "De hoeveelheden hieronder gelden voor dit aantal porties.",
      cookingMode: "Kookmodus",
      cookingModeHint: "Stap voor stap koken met grote tekst, tikken en spraak.",
      startCooking: "Start met koken",
      ingredientProgress: "Ingrediënt {current} van {total}",
      stepProgress: "Stap {current} van {total}",
      finishTitle: "Klaar!",
      finishText: "Eet smakelijk.",
      previous: "Vorige",
      nextItem: "Volgende",
      startVoice: "Start spraak",
      stopVoice: "Stop spraak",
      listening: "Luistert… zeg ‘volgende’ of ‘terug’",
      voiceUnsupported: "Spraakherkenning wordt niet ondersteund in deze browser.",
      micDenied: "Microfoontoegang is geweigerd.",
      voiceError: "Spraakherkenning is gestopt.",
      tapHint: "Tik om verder te gaan",
      voiceHint: "Of zeg ‘volgende’ of ‘terug’",
      exitCooking: "Kookmodus sluiten",
      scaleNote: "Alleen getallen aan het begin van een ingrediënt worden geschaald.",
      doneCooking: "Klaar"
    },
    shopping: {
      title: "Boodschappen",
      soon: "Binnenkort",
      placeholderTitle: "Boodschappenlijst per recept",
      placeholderText: "Deze functie komt later. Straks zie je hier per recept een boodschappenlijst die automatisch meeschaalt met het aantal porties.",
      step1: "Kies een recept en het aantal porties.",
      step2: "De benodigde hoeveelheden worden samengevoegd.",
      step3: "Vink producten af tijdens het winkelen."
    },
    brainstorm: {
      title: "Brainstormen met AI",
      readyTitle: "Klaar om te brainstormen?",
      readyText: "Beantwoord een paar vragen en ontvang een recept. Met de Google login krijg je direct een recept. Zonder login kopieer je een prompt naar de AI-chat van je keuze en plak je het antwoord terug.",
      useOwnChatBtn: "Gebruik mijn eigen AI-chat",
      builtInAiBtn: "Gebruik ingebouwde AI",
      builtInAiHint: "Log in met Google om recepten direct in Pantry te laten maken.",
      howItWorks: "Hoe het werkt",
      startBtn: "Start met brainstormen",
      stepCounter: "Stap {current} van {total}",
      step1Title: "Waarmee wil je beginnen?",
      step1Text: "Kook met wat je in huis hebt, of begin met een nieuw idee.",
      choicePantry: "Gebruik wat ik in huis heb",
      choiceFresh: "Begin met een nieuw idee",
      step2PantryTitle: "Wat heb je in huis?",
      step2PantryText: "Noem de ingrediënten die je wilt gebruiken. Een paar is genoeg.",
      step2PantryLabel: "Ingrediënten in huis",
      step2PantryPlaceholder: "bijv. pasta, tomaten, kaas",
      step2CravingTitle: "Waar heb je zin in?",
      step2CravingText: "Beschrijf het gerecht of de smaken waar je zin in hebt.",
      step2CravingLabel: "Jouw zin",
      step2CravingPlaceholder: "bijv. iets pittigs met kip",
      step3Title: "Allergieën of voorkeuren?",
      step3Text: "Kies wat van toepassing is, of voeg je eigen wens toe.",
      restrictionNone: "Geen allergieën of voorkeuren",
      restrictionVegetarian: "Vegetarisch",
      restrictionVegan: "Veganistisch",
      restrictionGlutenFree: "Glutenvrij",
      restrictionDairyFree: "Zuivelvrij",
      restrictionNutFree: "Notenvrij",
      restrictionsOtherLabel: "Iets anders (optioneel)",
      restrictionsOtherPlaceholder: "bijv. geen champignons",
      step4Title: "Wat voor maaltijd?",
      step4Text: "Kies de maaltijd waar dit recept voor is.",
      mealBreakfast: "Ontbijt",
      mealLunch: "Lunch",
      mealDinner: "Diner",
      mealSnack: "Snack",
      mealDessert: "Toetje",
      step5Title: "Hoeveel tijd heb je?",
      step5Text: "We houden het recept binnen deze tijd.",
      time15: "15 minuten",
      time30: "30 minuten",
      time45: "45 minuten",
      time60: "60 minuten",
      timeAny: "Geen limiet",
      step6Title: "Welk continent?",
      step6Text: "Kies een keukenregio om het verder te beperken.",
      continentAny: "Overal",
      continentAfrica: "Afrika",
      continentAsia: "Azië",
      continentEurope: "Europa",
      continentNorthAmerica: "Noord-Amerika",
      continentSouthAmerica: "Zuid-Amerika",
      continentOceania: "Oceanië",
      step7Title: "Welk land?",
      step7Text: "Kies een land voor de stijl van het recept.",
      countryLabel: "Land",
      countryPlaceholder: "Kies een land",
      countryAny: "Geen voorkeur",
      summaryTitle: "Controleer je keuzes",
      summaryText: "Bekijk je antwoorden en ga daarna verder.",
      summarySource: "Startpunt",
      summaryIngredients: "Wat je in huis hebt",
      summaryCraving: "Waar je zin in hebt",
      summaryRestrictions: "Allergieën en voorkeuren",
      summaryMealType: "Maaltijd",
      summaryMaxTime: "Maximale tijd",
      summaryContinent: "Continent",
      summaryCountry: "Land",
      copyPromptBtn: "Zie prompt",
      promptEyebrow: "Jouw prompt",
      promptTitle: "Kopieer de prompt",
      promptExplain: "Tik op de knop om de prompt te kopiëren. Deze prompt werkt het best met Gemini (gemini.google.com). Plak hem in een nieuwe chat en plak daarna het antwoord hieronder.",
      promptLabel: "Prompt",
      copyBtn: "Kopiëren",
      copied: "Gekopieerd",
      copyFailed: "Kopiëren mislukt",
      copiedToast: "Prompt gekopieerd.",
      copyFailedToast: "Kopiëren lukte niet. Selecteer de tekst en kopieer handmatig.",
      pasteLabel: "Geplakt antwoord van de AI",
      pastePlaceholder: "Plak hier het recept dat de AI teruggaf.",
      previewTitle: "Dit wordt opgeslagen",
      previewEmpty: "Plak een recept om een voorbeeld te zien.",
      previewNoCategory: "Geen categorie",
      previewNoSubcategory: "Geen subcategorie",
      missingTitle: "Het recept mist een titel. Controleer of het antwoord begint met ‘Title:’.",
      saveBtn: "Opslaan in Pantry",
      saveFailedToast: "Het recept kon niet worden opgeslagen.",
      addedToast: "Recept toegevoegd aan Pantry.",
      changeAnswers: "Antwoorden aanpassen",
      startOverBtn: "Opnieuw beginnen",
      ingredientsLabel: "Ingrediënten",
      stepsLabel: "Bereiding",
      generateBtn: "Recept maken",
      generatingTitle: "Recept wordt gemaakt…",
      generatingText: "We vragen Google om één recept voor 2 personen dat bij je keuzes past.",
      resultEyebrow: "Receptvoorstel",
      resultTitle: "Jouw recept",
      addBtn: "Toevoegen aan Pantry",
      retryInputBtn: "Opnieuw met andere invoer",
      rejectBtn: "Afwijzen",
      tryAgain: "Opnieuw proberen",
      errorTitle: "Geen recept ontvangen",
      errorInvalidKey: "Je aanmelding voor ingebouwde AI is verlopen. Log opnieuw in om verder te gaan.",
      reauthHint: "Log opnieuw in met Google. Daarna gaan we verder met je antwoorden.",
      signInAgain: "Opnieuw inloggen",
      errorPermission: "Je hebt op dit moment geen toegang tot ingebouwde AI. Controleer of je account is goedgekeurd.",
      errorRateLimit: "Je hebt je dagelijkse limiet van 20 recepten bereikt.",
      errorRateLimitReset: "Je dagelijkse limiet wordt op {date} om {time} opnieuw ingesteld.",
      errorTooManyRequests: "Je hebt te veel pogingen gedaan. Wacht heel even.",
      errorUpstreamRateLimited: "De receptendienst is even druk.",
      errorModelUnavailable: "Dit receptmodel is nu niet beschikbaar.",
      errorRequest: "Je aanvraag is te lang. Verkort je ingrediënten of voorkeuren om verder te gaan.",
      errorServer: "Google kon geen recept maken. Probeer het zo opnieuw.",
      errorNetwork: "Je bent offline of de verbinding is verbroken. Controleer je internet en probeer het opnieuw.",
      errorMalformed: "Het antwoord was onvolledig. Probeer het opnieuw.",
      retryCountdown: "Opnieuw proberen over {seconds} s.",
      retryReady: "Je kunt het nu opnieuw proberen.",
      aiNoticeTitle: "Built-in AI gebruiken",
      aiNoticeBody: "Built-in AI stuurt je antwoorden en je aanmelding via de Pantry-server naar Google Gemini. Google mag deze gegevens gebruiken om zijn diensten te verbeteren, en mensen kunnen ze inzien. Vul alleen gezondheidsgegevens of persoonlijke details in als je dit wilt. Je recepten worden niet verstuurd.",
      aiNoticeDisclaimer: "AI-gegenereerde recepten zijn uitsluitend bedoeld ter informatie. Controleer altijd de etiketten van de ingrediënten voordat je gaat koken.",
      aiNoticeContinue: "Doorgaan",
      aiNoticeCancel: "Annuleren"
    },
    profile: {
      title: "Profiel",
      googleAccount: "Google-account",
      guestName: "Lokale modus",
      guestHint: "Je recepten worden alleen in deze browser bewaard. Log in om ze ook in Google Drive te bewaren.",
      guestBadge: "Lokaal",
      driveHint: "Je recepten worden bewaard in de map Pantry App in je Google Drive.",
      driveBadge: "Drive",
      signIn: "Inloggen met Google",
      signInHint: "Optioneel. Je lokale recepten worden samengevoegd met je Drive.",
      signedIn: "Je bent ingelogd. Lokale recepten zijn samengevoegd.",
      signedInUnsaved: "Je bent ingelogd, maar de wijzigingen konden nog niet naar Drive worden opgeslagen.",
      signOut: "Uitloggen",
      signOutHint: "Je gaat terug naar de lokale modus. Je recepten blijven in Drive staan.",
      signOutTitle: "Uitloggen?",
      signOutText: "Je gaat terug naar de lokale modus op dit apparaat. Je recepten blijven in Google Drive bewaard."
    },
    settings: {
      title: "Instellingen",
      language: "Taal",
      units: "Eenheden",
      unitsMetric: "Metrisch (g, ml, °C)",
      unitsUs: "Amerikaans (oz, cups, °F)",
      unitsHint: "Wordt gebruikt wanneer Brainstorm nieuwe recepten maakt. Bestaande recepten worden niet omgerekend.",
      unitsChanged: "Eenheden bijgewerkt",
      tutorial: "Rondleiding",
      tutorialHint: "Bekijk de uitleg opnieuw.",
      manual: "Gids",
      manualHint: "Handleiding voor de app.",
      exportTitle: "Recepten exporteren",
      exportHint: "Download alle recepten als ZIP met tekstbestanden.",
      exportDone: "Recepten geëxporteerd.",
      exportEmpty: "Er zijn nog geen recepten om te exporteren.",
      importTitle: "Recepten importeren",
      importHint: "Importeer een ZIP-bestand of tekstbestand met recepten.",
      importDone: "{count} recept(en) geïmporteerd, {skipped} overgeslagen.",
      importNone: "Geen recepten gevonden in dit bestand.",
      importError: "Dit bestand kon niet worden gelezen.",
      notSorted: "Niet gesorteerd",
      copyLabel: "kopie",
      signOutUnsavedTitle: "Wijzigingen niet opgeslagen",
      signOutUnsavedText: "Je wijzigingen konden niet worden opgeslagen. Als je nu uitlogt, kunnen ze verloren gaan.",
      signOutAnyway: "Toch uitloggen",
      staySignedIn: "Blijf ingelogd",
      about: "Over Pantry",
      version: "Versie 1.0",
      dataLocation: "Lokaal in deze browser, of in Google Drive als je inlogt.",
      signedOut: "Je bent uitgelogd. Pantry werkt nu lokaal.",
      brainstormTitle: "Brainstormen met AI",
      brainstormConnected: "Verbonden",
      brainstormNotConnected: "Niet verbonden",
      brainstormConnectedHint: "Ingebouwde AI is actief. Je aanvragen gaan via een Pantry-server naar Google.",
      brainstormNotConnectedHint: "Gebruik je eigen AI-chat, of log in met Google voor ingebouwde AI.",
      disconnectBrainstorm: "Uitloggen bij ingebouwde AI",
      disconnectBrainstormHint: "Beëindigt de aanmelding voor ingebouwde AI. Je kunt altijd opnieuw inloggen.",
      disconnectBrainstormTitle: "Uitloggen bij ingebouwde AI?",
      disconnectBrainstormText: "Je kunt daarna geen recepten maken met ingebouwde AI tot je opnieuw inlogt. Je recepten en je Drive-verbinding blijven ongewijzigd.",
      brainstormDisconnected: "Uitgelogd bij ingebouwde AI.",
      languageChanged: "Taal gewijzigd."
    },
    manual: {
      title: "Gids",
      introTitle: "Wat is Pantry?",
      introBody: "Pantry is een eenvoudige receptenapp. Je recepten zijn tekst alleen: titel, categorie, ingrediënten en bereidingswijze. Er zijn geen foto’s.",
      startTitle: "Beginnen en inloggen",
      startBody: "Tik op het startscherm om Pantry op dit apparaat te gebruiken. Inloggen is optioneel. Wil je inloggen met Google? Open dan Instellingen via het tandwiel rechtsboven. Bovenaan staat je accountkaart: daar zie je of je lokaal werkt of met Google Drive, en daar log je in of uit. De app gebruikt de drive.file-scope en mag alleen bestanden zien en bewerken die de app zelf heeft aangemaakt.",
      dataTitle: "Waar staan je recepten?",
      dataBody: "Je recepten blijven altijd op dit apparaat, in deze browser, bewaard. Na inloggen met Google worden ze ook bewaard in je eigen Google Drive, in de map Pantry App, in het bestand pantry-data.json. Bij het inloggen worden lokale recepten en categorieën samengevoegd met je Drive. Als je uitlogt of je aanmelding verloopt, blijven de recepten op dit apparaat staan. Lokale recepten worden alleen samengevoegd met Drive als dezelfde Google-account opnieuw inlogt. Wis je de gegevens van de site of je browserprofiel, dan verdwijnen de recepten van dit apparaat.",
      recipesTitle: "Recepten beheren",
      recipesBody: "Open een recept en tik op het potlood om titel, categorie, subcategorie, ingrediënten of stappen te wijzigen. Wil je meerdere recepten tegelijk aanpassen, tik dan in de kookmodus op het potlood, kies de recepten en verplaats ze naar een andere categorie of subcategorie, of verwijder ze.",
      servingsTitle: "Porties",
      servingsBody: "Bij een nieuw recept kies je zelf voor hoeveel personen het is, standaard 2. Een recept opent met dat aantal. Met de plus- en minknoppen pas je het aantal porties aan. Getallen aan het begin van een ingrediënt worden direct geschaald.",
      cookingTitle: "Kookmodus",
      cookingBody: "De kookmodus toont de stappen één voor één. De ingrediëntenbalk bovenaan blijft zichtbaar, zodat je tijdens het koken de hoeveelheden kunt controleren. Gebruik de knoppen om tussen de stappen te wisselen.",
      voiceTitle: "Spraak en scherm aan",
      voiceBody: "Spraakherkenning gebruikt de Web Speech API en werkt in de meeste Chromium-browsers en Safari, niet in Firefox. Zolang een recept open is, probeert Pantry het scherm aan te houden met de Wake Lock API. Als je browser dat niet ondersteunt, werkt de app gewoon zonder.",
      languageTitle: "Taal",
      languageBody: "Pantry is beschikbaar in het Nederlands, Duits en Engels. Bij de eerste start wordt je browsertaal voorgesteld. Je kunt de taal later wijzigen bij Instellingen. Receptteksten worden niet automatisch vertaald.",
      shoppingTitle: "Boodschappen",
      shoppingBody: "Boodschappen is nog een placeholder. Later zie je hier per recept een boodschappenlijst die automatisch meeschaalt met het aantal porties.",
      brainstormTitle: "Brainstormen",
      brainstormBody: "Brainstorm gebruikt de AI van Google, Gemini, om recepten voor te stellen op basis van de ingrediënten die je hebt. Je antwoorden worden via een Pantry-server naar Google gestuurd, en je opgeslagen recepten worden niet meegestuurd.",
      privacyTitle: "Privacy en uitloggen",
      privacyBody: "Je kunt Pantry direct gebruiken, en je recepten worden dan alleen in deze browser bewaard. Wil je ze in Google Drive bewaren, log dan in via instellingen. Pantry gebruikt de drive.file-scope en kan alleen bestanden zien die de app zelf aanmaakt. Pantry gebruikt geen analytics en toont geen advertenties. Je recepten blijven in deze browser, met of zonder inloggen. Als je uitlogt, wordt de toegang tot je Drive ingetrokken en ga je terug naar de lokale modus, met een kopie van je recepten op dit apparaat. Je recepten blijven ook in Google Drive staan. Iedereen die deze browser gebruikt, kan die kopie zien. Log dus uit op gedeelde apparaten en wis de gegevens van de site als je klaar bent. Lokale recepten worden alleen samengevoegd met Drive als dezelfde Google-account opnieuw inlogt. De ingebouwde AI in Brainstorm gebruikt wel een Pantry-server: bij een receptverzoek worden je Brainstorm-antwoorden en je inlogtoken naar die server gestuurd. De server controleert of je een goedgekeurde tester bent en stuurt het verzoek door naar Google. Je recepten worden niet meegestuurd. Je kunt de toegang altijd intrekken via je Google-account.",
      version: "Pantry 1.0 — statische receptenapp"
    },
    errors: {
      authFailed: "Inloggen is niet gelukt.",
      authDenied: "Inloggen is geannuleerd.",
      driveLoad: "Je recepten konden niet worden geladen.",
      localSave: "Je wijzigingen konden niet in deze browser worden opgeslagen.",
      sessionExpired: "Je sessie is verlopen. Log opnieuw in om verder te gaan.",
      storageCorrupt: "De gegevens in Google Drive zijn niet leesbaar."
    }
  },

  en: {
    common: {
      back: "Back",
      close: "Close",
      cancel: "Cancel",
      save: "Save",
      add: "Add",
      edit: "Edit",
      delete: "Delete",
      next: "Next",
      done: "Done",
      all: "All",
      error: "Something went wrong.",
      offline: "You are offline. Showing the last saved data.",
      savedLocally: "Saved locally. We’ll try again later.",
      sessionExpired: "Your session has expired.",
      reauthenticate: "Sign in again"
    },
    categories: {
      breakfast: "Breakfast",
      lunch: "Lunch",
      dinner: "Dinner",
      snack: "Snack",
      dessert: "Dessert",
      notSorted: "Not sorted"
    },
    subcategories: {
      meat: "Meat",
      fish: "Fish",
      vegetarian: "Vegetarian",
      vegan: "Vegan",
      sweet: "Sweet",
      savory: "Savory"
    },
    nav: {
      cooking: "Cooking",
      shopping: "Shopping",
      brainstorm: "Brainstorm",
      settings: "Settings",
      main: "Main navigation"
    },
    splash: {
      configMissing: "Google sign-in is not configured. You can use Pantry locally. Add a Google Client ID to config.js for Drive.",
      gisUnavailable: "Google sign-in could not be loaded. Check your internet connection and reload the page."
    },
    language: {
      title: "Choose your language",
      detected: "Detected from your browser: {language}.",
      detectedUnknown: "We couldn’t read your browser language. Choose a language.",
      label: "Language",
      hint: "The app is available in Dutch, German and English.",
      continue: "Continue"
    },
    welcome: {
      title: "Welcome to Pantry",
      text: "Choose where to start. You can switch tabs at any time.",
      skipTutorial: "Skip the tutorial",
      cookingTitle: "Cooking",
      cookingText: "Browse, search, and add recipes.",
      shoppingTitle: "Shopping",
      shoppingText: "Soon: lists for each recipe.",
      brainstormTitle: "Brainstorm",
      brainstormText: "Build a prompt for your AI chat or let Google suggest a recipe."
    },
    tutorial: {
      step1Title: "Cooking",
      step1Text: "Search by title or ingredient, filter by category, and add your own recipes.",
      step2Title: "Servings",
      step2Text: "Open a recipe and adjust the serving count at the top. Ingredient amounts update instantly.",
      step3Title: "Cooking mode",
      step3Text: "Turn on cooking mode for a step-by-step view. Tap or say ‘next’ or ‘back’",
      step4Title: "Local or in Drive",
      step4Text: "Your recipes are kept in this browser. Sign in via settings to also keep them in the Pantry App folder in your Google Drive. There are no photos. Built-in AI in Brainstorm sends your answers through a Pantry server to Google.",
      skip: "Skip",
      back: "Back",
      next: "Next",
      done: "Get started",
      counter: "{current} of {total}"
    },
    cooking: {
      title: "Cooking",
      searchPlaceholder: "Search by title or ingredient",
      searchClear: "Clear search",
      addRecipe: "Add recipe",
      useBrainstorm: "Use Brainstorm",
      pasteRecipe: "Paste recipe",
      pasteRecipeLabel: "Pasted recipe",
      pasteRecipePlaceholder: "Paste the recipe here, starting with ‘Title:’.",
      clearPaste: "Clear",
      uploadPicture: "Upload picture",
      editCategories: "Edit categories",
      editMenuTitle: "What do you want to edit?",
      editSubcategories: "Edit subcategories",
      editRecipes: "Edit recipes",
      noRecipesTitle: "No recipes yet",
      noRecipesText: "Add your first recipe and start cooking.",
      noResultsTitle: "No recipes found",
      noResultsText: "Try another search term or category.",
      addFirst: "Add your first recipe",
      noIngredients: "No ingredients",
      noSteps: "No steps",
      categoriesTitle: "Categories",
      categoriesHint: "Add, rename, or remove categories. A category in use cannot be removed.",
      newCategoryPlaceholder: "New category",
      categoryEmpty: "Enter a category name.",
      categoryDuplicate: "This category already exists.",
      categoryInUse: "This category is used by {count} recipe(s).",
      categoryLast: "At least one category must remain.",
      categoryAdded: "Category added.",
      categoryRenamed: "Category renamed.",
      categoryDeleted: "Category removed.",
      restoreDefaults: "Restore default categories",
      defaultsRestored: "Default categories added.",
      defaultsPresent: "The default categories are already in the list.",
      subcategoriesTitle: "Subcategories",
      addSubcategory: "Add subcategory",
      subcategoryPlaceholder: "New subcategory",
      subcategoryAdded: "Subcategory added.",
      subcategoryDuplicate: "This subcategory already exists.",
      subcategoryEmpty: "Enter a subcategory name.",
      subcategoryLabel: "Subcategory",
      noSubcategory: "None",
      subcategoriesHint: "Choose a category to manage its subcategories. Renaming or deleting also updates the recipes that use them.",
      subcategoryNameLabel: "Name",
      renameSubcategory: "Rename subcategory",
      deleteSubcategory: "Delete subcategory",
      deleteSubcategoryTitle: "Delete subcategory?",
      deleteSubcategoryText: "‘{name}’ will be removed. Recipes that use it will have no subcategory.",
      subcategoryRenamed: "Subcategory renamed.",
      subcategoryDeleted: "Subcategory removed.",
      noSubcategories: "No subcategories yet.",
      categoryNameLabel: "Name",
      renameCategory: "Rename category",
      deleteCategory: "Delete category",
      deleteCategoryTitle: "Delete category?",
      deleteCategoryText: "‘{name}’ will be removed.",
      clearFilters: "Clear filters",
      selectAllVisible: "Select all visible",
      deselectAllVisible: "Deselect all visible",
      selectedCount: "{count} selected",
      editCategory: "Edit category",
      editSubcategory: "Edit subcategory",
      exportSelected: "Export",
      shareRecipe: "Share recipe",
      shareAsText: "Share as text",
      exportRecipe: "Export as ZIP",
      shareCopied: "Recipe copied.",
      shareFailed: "Could not share.",
      deleteRecipesTitle: "Delete recipes?",
      deleteRecipesText: "{count} recipe(s) will be permanently deleted.",
      recipesDeleted: "{count} recipe(s) deleted.",
      recipesUpdated: "{count} recipe(s) updated.",
      nothingToCook: "This recipe has no ingredients or steps to show yet.",
      deleteRecipeTitle: "Delete recipe?",
      deleteRecipeText: "‘{title}’ will be permanently deleted.",
      recipeDeleted: "Recipe deleted.",
      recipeSaved: "Recipe saved.",
      recipeUpdated: "Recipe updated.",
      newRecipe: "New recipe",
      editRecipe: "Edit recipe",
      titleLabel: "Title",
      titlePlaceholder: "e.g. Pasta sauce",
      categoryLabel: "Category",
      ingredientsLabel: "Ingredients",
      ingredientsHint: "One ingredient per line. Numbers at the start are scaled.",
      ingredientsPlaceholder: "2 onions\n1 can of tomatoes\nsalt to taste",
      stepsLabel: "Steps",
      stepsHint: "One step per line.",
      stepsPlaceholder: "Chop the onion.\nCook the pasta.\nMix everything.",
      titleRequired: "Enter a title.",
      categoryRequired: "Choose a category.",
      saveRecipe: "Save recipe",
      backToList: "Back to recipes",
      ingredientsTitle: "Ingredients",
      ingredientsBarAria: "Show ingredients",
      ingredientsBarLabel: "Ingredients · {name}",
      ingredientsBarMore: "+{count}",
      ingredientsBarFallback: "Ingredients ({count})",
      ingredientsFullscreen: "Full screen",
      ingredientsClose: "Close",
      stepsTitle: "Steps",
      servingsLabel: "Servings",
      servingsOne: "1 serving",
      servingsOther: "{count} servings",
      decreaseServings: "Fewer servings",
      increaseServings: "More servings",
      servingsHint: "The amounts below are for this many servings.",
      cookingMode: "Cooking mode",
      cookingModeHint: "Step-by-step cooking with large text, tapping, and voice.",
      startCooking: "Start cooking",
      ingredientProgress: "Ingredient {current} of {total}",
      stepProgress: "Step {current} of {total}",
      finishTitle: "Done!",
      finishText: "Enjoy your meal.",
      previous: "Previous",
      nextItem: "Next",
      startVoice: "Start voice",
      stopVoice: "Stop voice",
      listening: "Listening… say ‘next’ or ‘back’",
      voiceUnsupported: "Voice recognition is not supported in this browser.",
      micDenied: "Microphone access was denied.",
      voiceError: "Voice recognition stopped.",
      tapHint: "Tap to continue",
      voiceHint: "Or say ‘next’ or ‘back’",
      exitCooking: "Exit cooking mode",
      scaleNote: "Only numbers at the start of an ingredient are scaled.",
      doneCooking: "Done"
    },
    shopping: {
      title: "Shopping",
      soon: "Coming soon",
      placeholderTitle: "Shopping list per recipe",
      placeholderText: "This feature is coming later. Soon you’ll see a shopping list for each recipe that updates automatically with the serving count.",
      step1: "Choose a recipe and serving count.",
      step2: "The needed amounts are combined.",
      step3: "Check off items while shopping."
    },
    brainstorm: {
      title: "Brainstorm with AI",
      readyTitle: "Ready to brainstorm?",
      readyText: "Answer a few questions to get a recipe. With a Google login you get a recipe right away. Without one, you copy a prompt into the AI chat of your choice and paste the reply back.",
      useOwnChatBtn: "Use my own AI chat",
      builtInAiBtn: "Use built-in AI",
      builtInAiHint: "Sign in with Google to have recipes created directly in Pantry.",
      howItWorks: "How it works",
      startBtn: "Start Brainstorming",
      stepCounter: "Step {current} of {total}",
      step1Title: "What should we start with?",
      step1Text: "Cook with what you have at home, or start with a new idea.",
      choicePantry: "Use what I have at home",
      choiceFresh: "Start with a new idea",
      step2PantryTitle: "What do you have at home?",
      step2PantryText: "List the ingredients you want to use. A few is enough.",
      step2PantryLabel: "Ingredients you have",
      step2PantryPlaceholder: "e.g. pasta, tomatoes, cheese",
      step2CravingTitle: "What are you craving?",
      step2CravingText: "Describe the dish or flavours you feel like.",
      step2CravingLabel: "Your craving",
      step2CravingPlaceholder: "e.g. something spicy with chicken",
      step3Title: "Any allergies or preferences?",
      step3Text: "Choose what applies, or add your own.",
      restrictionNone: "No allergies or preferences",
      restrictionVegetarian: "Vegetarian",
      restrictionVegan: "Vegan",
      restrictionGlutenFree: "Gluten-free",
      restrictionDairyFree: "Dairy-free",
      restrictionNutFree: "Nut-free",
      restrictionsOtherLabel: "Something else (optional)",
      restrictionsOtherPlaceholder: "e.g. no mushrooms",
      step4Title: "What kind of meal?",
      step4Text: "Pick the meal this recipe is for.",
      mealBreakfast: "Breakfast",
      mealLunch: "Lunch",
      mealDinner: "Dinner",
      mealSnack: "Snack",
      mealDessert: "Dessert",
      step5Title: "How much time do you have?",
      step5Text: "We’ll keep the recipe within this time.",
      time15: "15 minutes",
      time30: "30 minutes",
      time45: "45 minutes",
      time60: "60 minutes",
      timeAny: "No limit",
      step6Title: "Which continent?",
      step6Text: "Pick a cuisine region to narrow it down.",
      continentAny: "Anywhere",
      continentAfrica: "Africa",
      continentAsia: "Asia",
      continentEurope: "Europe",
      continentNorthAmerica: "North America",
      continentSouthAmerica: "South America",
      continentOceania: "Oceania",
      step7Title: "Which country?",
      step7Text: "Choose a country for the recipe style.",
      countryLabel: "Country",
      countryPlaceholder: "Choose a country",
      countryAny: "Any country",
      summaryTitle: "Review your choices",
      summaryText: "Check your answers, then continue.",
      summarySource: "Starting point",
      summaryIngredients: "What you have",
      summaryCraving: "Craving",
      summaryRestrictions: "Allergies & preferences",
      summaryMealType: "Meal type",
      summaryMaxTime: "Maximum time",
      summaryContinent: "Continent",
      summaryCountry: "Country",
      copyPromptBtn: "Get prompt",
      promptEyebrow: "Your prompt",
      promptTitle: "Copy the prompt",
      promptExplain: "Tap the button to copy the prompt. This prompt works best in Gemini (gemini.google.com). Paste it into a new chat, then paste the reply below.",
      promptLabel: "Prompt",
      copyBtn: "Copy",
      copied: "Copied",
      copyFailed: "Could not copy",
      copiedToast: "Prompt copied.",
      copyFailedToast: "Could not copy. Select the text and copy it manually.",
      pasteLabel: "Pasted AI reply",
      pastePlaceholder: "Paste the recipe the AI returned here.",
      previewTitle: "This will be saved",
      previewEmpty: "Paste a recipe to see a preview.",
      previewNoCategory: "No category",
      previewNoSubcategory: "No subcategory",
      missingTitle: "The recipe is missing a title. Check that the reply starts with ‘Title:’.",
      saveBtn: "Save to Pantry",
      saveFailedToast: "The recipe could not be saved.",
      addedToast: "Recipe added to Pantry.",
      changeAnswers: "Change answers",
      startOverBtn: "Start over",
      ingredientsLabel: "Ingredients",
      stepsLabel: "Steps",
      generateBtn: "Create recipe",
      generatingTitle: "Creating a recipe…",
      generatingText: "We’re asking Google for one recipe for 2 servings that matches your choices.",
      resultEyebrow: "Recipe suggestion",
      resultTitle: "Your recipe",
      addBtn: "Add to Pantry",
      retryInputBtn: "Try again with new input",
      rejectBtn: "Discard",
      tryAgain: "Try again",
      errorTitle: "No recipe received",
      errorInvalidKey: "Your built-in AI sign-in has expired. Sign in again to continue.",
      reauthHint: "Sign in again with Google. We’ll then continue with your answers.",
      signInAgain: "Sign in again",
      errorPermission: "You don't have access to built-in AI right now. Check that your account is approved.",
      errorRateLimit: "You reached your daily limit of 20 recipes.",
      errorRateLimitReset: "Your daily limit resets on {date} at {time}.",
      errorTooManyRequests: "You’ve made too many attempts. Please wait a moment.",
      errorUpstreamRateLimited: "The recipe service is busy right now.",
      errorModelUnavailable: "This recipe model is not available right now.",
      errorRequest: "Your request is too long. Shorten your ingredients or preferences to continue.",
      errorServer: "Google could not create a recipe. Try again shortly.",
      errorNetwork: "You are offline or the connection was interrupted. Check your internet and try again.",
      errorMalformed: "The reply was incomplete. Try again.",
      retryCountdown: "Try again in {seconds}s.",
      retryReady: "You can try again now.",
      aiNoticeTitle: "Before you use built-in AI",
      aiNoticeBody: "Built-in AI sends your answers and sign-in through the Pantry server to Google Gemini. Google may use this data to improve its services, and people may read it. Only enter health details or personal information if you wish to do so. Your recipes are not sent.",
      aiNoticeDisclaimer: "AI-generated recipes are for informational purposes only. Always check physical ingredient labels before cooking.",
      aiNoticeContinue: "Continue",
      aiNoticeCancel: "Cancel"
    },
    profile: {
      title: "Profile",
      googleAccount: "Google account",
      guestName: "Local mode",
      guestHint: "Your recipes are stored only in this browser. Sign in to keep them in Google Drive as well.",
      guestBadge: "Local",
      driveHint: "Your recipes are stored in the Pantry App folder in your Google Drive.",
      driveBadge: "Drive",
      signIn: "Sign in with Google",
      signInHint: "Optional. Your local recipes are merged into your Drive.",
      signedIn: "Signed in. Local recipes have been merged.",
      signedInUnsaved: "Signed in, but your changes could not be saved to Drive yet.",
      signOut: "Sign out",
      signOutHint: "Return to local mode. Your recipes remain in Drive.",
      signOutTitle: "Sign out?",
      signOutText: "You will return to local mode on this device. Your recipes remain in Google Drive."
    },
    settings: {
      title: "Settings",
      language: "Language",
      units: "Units",
      unitsMetric: "Metric (g, ml, °C)",
      unitsUs: "US (oz, cups, °F)",
      unitsHint: "Used when Brainstorm creates new recipes. Existing recipes are not converted.",
      unitsChanged: "Units updated",
      tutorial: "Tutorial",
      tutorialHint: "View the walkthrough again.",
      manual: "Guide",
      manualHint: "User manual for the app.",
      exportTitle: "Export recipes",
      exportHint: "Download all recipes as a ZIP of text files.",
      exportDone: "Recipes exported.",
      exportEmpty: "There are no recipes to export yet.",
      importTitle: "Import recipes",
      importHint: "Import a ZIP file or a text file with recipes.",
      importDone: "{count} recipe(s) imported, {skipped} skipped.",
      importNone: "No recipes found in this file.",
      importError: "This file could not be read.",
      notSorted: "Not sorted",
      copyLabel: "copy",
      signOutUnsavedTitle: "Changes not saved",
      signOutUnsavedText: "Your changes could not be saved. If you sign out now, they may be lost.",
      signOutAnyway: "Sign out anyway",
      staySignedIn: "Stay signed in",
      about: "About Pantry",
      version: "Version 1.0",
      dataLocation: "Locally in this browser, or in Google Drive when signed in.",
      signedOut: "You have been signed out. Pantry now works locally.",
      brainstormTitle: "Brainstorm with AI",
      brainstormConnected: "Connected",
      brainstormNotConnected: "Not connected",
      brainstormConnectedHint: "Built-in AI is active. Requests go through a Pantry server to Google.",
      brainstormNotConnectedHint: "Use your own AI chat, or sign in with Google for built-in AI.",
      disconnectBrainstorm: "Sign out of built-in AI",
      disconnectBrainstormHint: "Ends the built-in AI sign-in. You can sign in again at any time.",
      disconnectBrainstormTitle: "Sign out of built-in AI?",
      disconnectBrainstormText: "You won't be able to create recipes with built-in AI until you sign in again. Your recipes and Drive connection are not affected.",
      brainstormDisconnected: "Signed out of built-in AI.",
      languageChanged: "Language changed."
    },
    manual: {
      title: "Guide",
      introTitle: "What is Pantry?",
      introBody: "Pantry is a simple recipe app. Recipes are text only: title, category, ingredients, and steps. There are no photos.",
      startTitle: "Getting started and signing in",
      startBody: "Tap the start screen to use Pantry on this device. Signing in is optional. To sign in with Google, open Settings with the gear icon at the top right. The account card at the top shows whether you are in local mode or on Google Drive, and that is where you sign in or out. The app uses the drive.file scope and can only access files it has created itself.",
      dataTitle: "Where are your recipes?",
      dataBody: "Your recipes are always kept on this device, in this browser. After signing in with Google, they are also saved in your own Google Drive, in the Pantry App folder, in the file pantry-data.json. Signing in merges your local recipes and categories into your Drive. If you sign out or your sign-in expires, the recipes stay on this device. Local recipes are only merged into Drive when the same Google account signs in again. If you clear the site data or your browser profile, the recipes are removed from this device.",
      recipesTitle: "Managing recipes",
      recipesBody: "Open a recipe and tap the pencil to change its title, category, subcategory, ingredients or steps. To work on several recipes at once, tap the pencil in the cooking tab, choose the recipes, then move them to another category or subcategory, or delete them.",
      servingsTitle: "Servings",
      servingsBody: "When you add a recipe, you choose how many servings it makes (2 by default). A recipe opens at that number. Use the plus and minus buttons to change the serving count. Numbers at the start of an ingredient are scaled instantly.",
      cookingTitle: "Cooking mode",
      cookingBody: "Cooking mode shows the steps one at a time. The ingredients bar at the top stays visible, so you can check amounts while you cook. Use the buttons to move between steps.",
      voiceTitle: "Voice and wake lock",
      voiceBody: "Voice recognition uses the Web Speech API and works in most Chromium browsers and Safari, not in Firefox. While a recipe is open, Pantry tries to keep the screen awake with the Wake Lock API. If your browser does not support it, the app still works without it.",
      languageTitle: "Language",
      languageBody: "Pantry is available in Dutch, German, and English. On first start, your browser language is suggested. You can change the language later in Settings. Recipe text is not translated automatically.",
      shoppingTitle: "Shopping",
      shoppingBody: "Shopping is still a placeholder. Later you’ll see a shopping list for each recipe that updates automatically with the serving count.",
      brainstormTitle: "Brainstorm",
      brainstormBody: "Brainstorm uses Google's AI, Gemini, to suggest recipes from the ingredients you have. Your answers are sent through a Pantry server to Google, and your saved recipes are not included.",
      privacyTitle: "Privacy and signing out",
      privacyBody: "You can use Pantry right away, and your recipes are then stored only in this browser. To keep them in Google Drive, sign in via Settings. Pantry uses the drive.file scope and can only see files it creates itself. Pantry uses no analytics and shows no ads. Your recipes stay in this browser, with or without signing in. When you sign out, access to your Drive is revoked and you return to local mode with a copy of your recipes on this device. Your recipes also remain in Google Drive. Anyone who uses this browser can see that copy, so sign out on shared devices and clear site data when you are done. Local recipes are only merged into Drive when the same Google account signs in again. Built-in AI in Brainstorm does use a Pantry server: when you ask for a recipe, your Brainstorm answers and your sign-in token are sent to that server, which checks that you are an approved tester and forwards the request to Google. Your recipes are not sent. You can revoke access at any time in your Google Account.",      
      version: "Pantry 1.0 — static recipe app"
    },
    errors: {
      authFailed: "Sign-in failed.",
      authDenied: "Sign-in was cancelled.",
      driveLoad: "Your recipes could not be loaded.",
      localSave: "Your changes could not be saved in this browser.",
      sessionExpired: "Your session has expired. Sign in again to continue.",
      storageCorrupt: "The data in Google Drive could not be read."
    }
  },

  de: {
    common: {
      back: "Zurück",
      close: "Schließen",
      cancel: "Abbrechen",
      save: "Speichern",
      add: "Hinzufügen",
      edit: "Bearbeiten",
      delete: "Löschen",
      next: "Weiter",
      done: "Fertig",
      all: "Alle",
      error: "Etwas ist schiefgelaufen.",
      offline: "Du bist offline. Die zuletzt gespeicherten Daten werden angezeigt.",
      savedLocally: "Lokal gespeichert. Wir versuchen es später erneut.",
      sessionExpired: "Deine Sitzung ist abgelaufen.",
      reauthenticate: "Erneut anmelden"
    },
    categories: {
      breakfast: "Frühstück",
      lunch: "Mittagessen",
      dinner: "Abendessen",
      snack: "Snack",
      dessert: "Dessert",
      notSorted: "Unsortiert"
    },
    subcategories: {
      meat: "Fleisch",
      fish: "Fisch",
      vegetarian: "Vegetarisch",
      vegan: "Vegan",
      sweet: "Süß",
      savory: "Herzhaft"
    },
    nav: {
      cooking: "Kochen",
      shopping: "Einkaufen",
      brainstorm: "Ideen",
      settings: "Einstellungen",
      main: "Hauptnavigation"
    },
    splash: {
      configMissing: "Google-Anmeldung ist nicht eingerichtet. Du kannst Pantry lokal nutzen. Für Drive füge eine Google Client-ID in config.js ein.",
      gisUnavailable: "Google-Anmeldung konnte nicht geladen werden. Prüfe deine Internetverbindung und lade die Seite neu."
    },
    language: {
      title: "Sprache wählen",
      detected: "Aus deinem Browser erkannt: {language}.",
      detectedUnknown: "Wir konnten deine Browsersprache nicht lesen. Wähle eine Sprache.",
      label: "Sprache",
      hint: "Die App ist auf Deutsch, Niederländisch und Englisch verfügbar.",
      continue: "Weiter"
    },
    welcome: {
      title: "Willkommen bei Pantry",
      text: "Wähle, wo du beginnen möchtest. Du kannst jederzeit den Tab wechseln.",
      skipTutorial: "Einführung überspringen",
      cookingTitle: "Kochen",
      cookingText: "Rezepte ansehen, suchen und hinzufügen.",
      shoppingTitle: "Einkaufen",
      shoppingText: "Bald: Listen pro Rezept.",
      brainstormTitle: "Ideen",
      brainstormText: "Erstelle einen Prompt für deinen KI-Chat oder lass Google ein Rezept vorschlagen."
    },
    tutorial: {
      step1Title: "Kochen",
      step1Text: "Suche nach Titel oder Zutat, filtere nach Kategorie und füge eigene Rezepte hinzu.",
      step2Title: "Portionen",
      step2Text: "Öffne ein Rezept und passe oben die Anzahl der Personen an. Die Mengen werden sofort aktualisiert.",
      step3Title: "Kochmodus",
      step3Text: "Aktiviere den Kochmodus für eine Schritt-für-Schritt-Ansicht. Tippe oder sage ‚weiter‘ oder ‚zurück‘",
      step4Title: "Lokal oder in Drive",
      step4Text: "Deine Rezepte werden in diesem Browser gespeichert. Melde dich über Einstellungen an, um sie auch im Ordner Pantry App in deinem Google Drive zu speichern. Es gibt keine Fotos. Die eingebaute KI in Brainstorm sendet deine Angaben über einen Pantry-Server an Google.",
      skip: "Überspringen",
      back: "Zurück",
      next: "Weiter",
      done: "Los geht’s",
      counter: "{current} von {total}"
    },
    cooking: {
      title: "Kochen",
      searchPlaceholder: "Nach Titel oder Zutat suchen",
      searchClear: "Suche löschen",
      addRecipe: "Rezept hinzufügen",
      useBrainstorm: "Brainstorm nutzen",
      pasteRecipe: "Rezept einfügen",
      pasteRecipeLabel: "Eingefügtes Rezept",
      pasteRecipePlaceholder: "Füge hier das Rezept ein, beginnend mit ‚Title:‘.",
      clearPaste: "Leeren",
      uploadPicture: "Foto hochladen",
      editCategories: "Kategorien bearbeiten",
      editMenuTitle: "Was möchtest du bearbeiten?",
      editSubcategories: "Unterkategorien bearbeiten",
      editRecipes: "Rezepte bearbeiten",
      noRecipesTitle: "Noch keine Rezepte",
      noRecipesText: "Füge dein erstes Rezept hinzu und starte mit dem Kochen.",
      noResultsTitle: "Keine Rezepte gefunden",
      noResultsText: "Versuche einen anderen Suchbegriff oder eine andere Kategorie.",
      addFirst: "Erstes Rezept hinzufügen",
      noIngredients: "Keine Zutaten",
      noSteps: "Keine Zubereitung",
      categoriesTitle: "Kategorien",
      categoriesHint: "Füge Kategorien hinzu, benenne sie um oder lösche sie. Eine verwendete Kategorie kann nicht gelöscht werden.",
      newCategoryPlaceholder: "Neue Kategorie",
      categoryEmpty: "Gib einen Kategorienamen ein.",
      categoryDuplicate: "Diese Kategorie gibt es bereits.",
      categoryInUse: "Diese Kategorie wird von {count} Rezept(en) verwendet.",
      categoryLast: "Mindestens eine Kategorie muss bleiben.",
      categoryAdded: "Kategorie hinzugefügt.",
      categoryRenamed: "Kategorie umbenannt.",
      categoryDeleted: "Kategorie gelöscht.",
      restoreDefaults: "Standardkategorien wiederherstellen",
      defaultsRestored: "Standardkategorien hinzugefügt.",
      defaultsPresent: "Die Standardkategorien sind bereits in der Liste.",
      subcategoriesTitle: "Unterkategorien",
      addSubcategory: "Unterkategorie hinzufügen",
      subcategoryPlaceholder: "Neue Unterkategorie",
      subcategoryAdded: "Unterkategorie hinzugefügt.",
      subcategoryDuplicate: "Diese Unterkategorie gibt es bereits.",
      subcategoryEmpty: "Gib einen Namen für die Unterkategorie ein.",
      subcategoryLabel: "Unterkategorie",
      noSubcategory: "Keine",
      subcategoriesHint: "Wähle eine Kategorie, um ihre Unterkategorien zu verwalten. Umbenennen oder Löschen aktualisiert auch die Rezepte, die sie verwenden.",
      subcategoryNameLabel: "Name",
      renameSubcategory: "Unterkategorie umbenennen",
      deleteSubcategory: "Unterkategorie löschen",
      deleteSubcategoryTitle: "Unterkategorie löschen?",
      deleteSubcategoryText: "„{name}“ wird gelöscht. Rezepte, die sie verwenden, haben danach keine Unterkategorie.",
      subcategoryRenamed: "Unterkategorie umbenannt.",
      subcategoryDeleted: "Unterkategorie gelöscht.",
      noSubcategories: "Noch keine Unterkategorien.",
      categoryNameLabel: "Name",
      renameCategory: "Kategorie umbenennen",
      deleteCategory: "Kategorie löschen",
      deleteCategoryTitle: "Kategorie löschen?",
      deleteCategoryText: "„{name}“ wird gelöscht.",
      clearFilters: "Filter löschen",
      selectAllVisible: "Alle sichtbaren auswählen",
      deselectAllVisible: "Alle sichtbaren abwählen",
      selectedCount: "{count} ausgewählt",
      editCategory: "Kategorie bearbeiten",
      editSubcategory: "Unterkategorie bearbeiten",
      exportSelected: "Exportieren",
      shareRecipe: "Rezept teilen",
      shareAsText: "Als Text teilen",
      exportRecipe: "Als ZIP exportieren",
      shareCopied: "Rezept kopiert.",
      shareFailed: "Teilen fehlgeschlagen.",
      deleteRecipesTitle: "Rezepte löschen?",
      deleteRecipesText: "{count} Rezept(e) werden endgültig gelöscht.",
      recipesDeleted: "{count} Rezept(e) gelöscht.",
      recipesUpdated: "{count} Rezept(e) aktualisiert.",
      nothingToCook: "Dieses Rezept hat noch keine Zutaten oder Schritte.",
      deleteRecipeTitle: "Rezept löschen?",
      deleteRecipeText: "„{title}“ wird endgültig gelöscht.",
      recipeDeleted: "Rezept gelöscht.",
      recipeSaved: "Rezept gespeichert.",
      recipeUpdated: "Rezept aktualisiert.",
      newRecipe: "Neues Rezept",
      editRecipe: "Rezept bearbeiten",
      titleLabel: "Titel",
      titlePlaceholder: "z. B. Pastasauce",
      categoryLabel: "Kategorie",
      ingredientsLabel: "Zutaten",
      ingredientsHint: "Eine Zutat pro Zeile. Zahlen am Anfang werden skaliert.",
      ingredientsPlaceholder: "2 Zwiebeln\n1 Dose Tomaten\nSalz nach Geschmack",
      stepsLabel: "Zubereitung",
      stepsHint: "Ein Schritt pro Zeile.",
      stepsPlaceholder: "Zwiebel würfeln.\nPasta kochen.\nAlles vermengen.",
      titleRequired: "Gib einen Titel ein.",
      categoryRequired: "Wähle eine Kategorie.",
      saveRecipe: "Rezept speichern",
      backToList: "Zurück zu Rezepten",
      ingredientsTitle: "Zutaten",
      ingredientsBarAria: "Zutaten anzeigen",
      ingredientsBarLabel: "Zutaten · {name}",
      ingredientsBarMore: "+{count}",
      ingredientsBarFallback: "Zutaten ({count})",
      ingredientsFullscreen: "Vollbild",
      ingredientsClose: "Schließen",
      stepsTitle: "Zubereitung",
      servingsLabel: "Portionen",
      servingsOne: "1 Person",
      servingsOther: "{count} Personen",
      decreaseServings: "Weniger Portionen",
      increaseServings: "Mehr Portionen",
      servingsHint: "Die Mengen unten gelten für diese Portionszahl.",
      cookingMode: "Kochmodus",
      cookingModeHint: "Schritt für Schritt kochen mit großer Schrift, Tippen und Sprache.",
      startCooking: "Kochen starten",
      ingredientProgress: "Zutat {current} von {total}",
      stepProgress: "Schritt {current} von {total}",
      finishTitle: "Fertig!",
      finishText: "Guten Appetit.",
      previous: "Zurück",
      nextItem: "Weiter",
      startVoice: "Sprache starten",
      stopVoice: "Sprache stoppen",
      listening: "Höre zu… sage ‚nächste‘ oder ‚zurück‘",
      voiceUnsupported: "Spracherkennung wird in diesem Browser nicht unterstützt.",
      micDenied: "Mikrofonzugriff wurde verweigert.",
      voiceError: "Spracherkennung wurde beendet.",
      tapHint: "Tippen, um fortzufahren",
      voiceHint: "Oder sage ‚weiter‘ oder ‚zurück‘",
      exitCooking: "Kochmodus schließen",
      scaleNote: "Nur Zahlen am Anfang einer Zutat werden skaliert.",
      doneCooking: "Fertig"
    },
    shopping: {
      title: "Einkaufen",
      soon: "Demnächst",
      placeholderTitle: "Einkaufsliste pro Rezept",
      placeholderText: "Diese Funktion kommt später. Bald siehst du hier pro Rezept eine Einkaufsliste, die sich automatisch an die Portionszahl anpasst.",
      step1: "Wähle ein Rezept und die Portionszahl.",
      step2: "Die benötigten Mengen werden zusammengeführt.",
      step3: "Hake Artikel beim Einkaufen ab."
    },
    brainstorm: {
      title: "Brainstormen mit KI",
      readyTitle: "Bereit zum Brainstormen?",
      readyText: "Beantworte ein paar Fragen um ein Rezept zu erhalten. Mit einem Google login erhältst du direkt ein Rezept. Ohne login kopierst du einen Prompt in den KI-Chat deiner Wahl und fügst die Antwort wieder ein.",
      useOwnChatBtn: "Eigenen KI-Chat verwenden",
      builtInAiBtn: "Eingebaute KI nutzen",
      builtInAiHint: "Melde dich mit Google an, um Rezepte direkt in Pantry erstellen zu lassen.",
      howItWorks: "So funktioniert es",
      startBtn: "Brainstorming starten",
      stepCounter: "Schritt {current} von {total}",
      step1Title: "Womit möchtest du beginnen?",
      step1Text: "Koche mit dem, was du zu Hause hast, oder beginne mit einer neuen Idee.",
      choicePantry: "Verwenden, was ich zu Hause habe",
      choiceFresh: "Mit einer neuen Idee beginnen",
      step2PantryTitle: "Was hast du zu Hause?",
      step2PantryText: "Nenne die Zutaten, die du verwenden möchtest. Ein paar reichen.",
      step2PantryLabel: "Vorhandene Zutaten",
      step2PantryPlaceholder: "z. B. Nudeln, Tomaten, Käse",
      step2CravingTitle: "Worauf hast du Lust?",
      step2CravingText: "Beschreibe das Gericht oder die Aromen, auf die du Lust hast.",
      step2CravingLabel: "Deine Lust",
      step2CravingPlaceholder: "z. B. etwas Scharfes mit Hähnchen",
      step3Title: "Allergien oder Vorlieben?",
      step3Text: "Wähle, was zutrifft, oder ergänze deinen eigenen Wunsch.",
      restrictionNone: "Keine Allergien oder Vorlieben",
      restrictionVegetarian: "Vegetarisch",
      restrictionVegan: "Vegan",
      restrictionGlutenFree: "Glutenfrei",
      restrictionDairyFree: "Milchfrei",
      restrictionNutFree: "Nussfrei",
      restrictionsOtherLabel: "Etwas anderes (optional)",
      restrictionsOtherPlaceholder: "z. B. keine Pilze",
      step4Title: "Welche Mahlzeit?",
      step4Text: "Wähle die Mahlzeit, für die das Rezept gedacht ist.",
      mealBreakfast: "Frühstück",
      mealLunch: "Mittagessen",
      mealDinner: "Abendessen",
      mealSnack: "Snack",
      mealDessert: "Dessert",
      step5Title: "Wie viel Zeit hast du?",
      step5Text: "Wir halten das Rezept in dieser Zeit.",
      time15: "15 Minuten",
      time30: "30 Minuten",
      time45: "45 Minuten",
      time60: "60 Minuten",
      timeAny: "Keine Begrenzung",
      step6Title: "Welcher Kontinent?",
      step6Text: "Wähle eine Küchenregion, um es einzugrenzen.",
      continentAny: "Überall",
      continentAfrica: "Afrika",
      continentAsia: "Asien",
      continentEurope: "Europa",
      continentNorthAmerica: "Nordamerika",
      continentSouthAmerica: "Südamerika",
      continentOceania: "Ozeanien",
      step7Title: "Welches Land?",
      step7Text: "Wähle ein Land für den Stil des Rezepts.",
      countryLabel: "Land",
      countryPlaceholder: "Wähle ein Land",
      countryAny: "Keine Vorliebe",
      summaryTitle: "Deine Auswahl prüfen",
      summaryText: "Prüfe deine Antworten und fahre dann fort.",
      summarySource: "Ausgangspunkt",
      summaryIngredients: "Was du zu Hause hast",
      summaryCraving: "Worauf du Lust hast",
      summaryRestrictions: "Allergien und Vorlieben",
      summaryMealType: "Mahlzeit",
      summaryMaxTime: "Maximale Zeit",
      summaryContinent: "Kontinent",
      summaryCountry: "Land",
      copyPromptBtn: "Erhalte prompt",
      promptEyebrow: "Dein Prompt",
      promptTitle: "Prompt kopieren",
      promptExplain: "Tippe auf die Schaltfläche, um den Prompt zu kopieren. Diese Anfrage funktioniert am besten mit Gemini (gemini.google.com). Füge sie in einen neuen Chat ein und füge die Antwort danach unten ein.",
      promptLabel: "Prompt",
      copyBtn: "Kopieren",
      copied: "Kopiert",
      copyFailed: "Kopieren fehlgeschlagen",
      copiedToast: "Prompt kopiert.",
      copyFailedToast: "Kopieren fehlgeschlagen. Markiere den Text und kopiere ihn manuell.",
      pasteLabel: "Eingefügte KI-Antwort",
      pastePlaceholder: "Füge hier das Rezept ein, das die KI zurückgegeben hat.",
      previewTitle: "Das wird gespeichert",
      previewEmpty: "Füge ein Rezept ein, um eine Vorschau zu sehen.",
      previewNoCategory: "Keine Kategorie",
      previewNoSubcategory: "Keine Unterkategorie",
      missingTitle: "Dem Rezept fehlt ein Titel. Prüfe, ob die Antwort mit „Title:“ beginnt.",
      saveBtn: "In Pantry speichern",
      saveFailedToast: "Das Rezept konnte nicht gespeichert werden.",
      addedToast: "Rezept zu Pantry hinzugefügt.",
      changeAnswers: "Antworten ändern",
      startOverBtn: "Neu beginnen",
      ingredientsLabel: "Zutaten",
      stepsLabel: "Zubereitung",
      generateBtn: "Rezept erstellen",
      generatingTitle: "Rezept wird erstellt…",
      generatingText: "Wir bitten Google um ein Rezept für 2 Portionen, das zu deinen Antworten passt.",
      resultEyebrow: "Rezeptvorschlag",
      resultTitle: "Dein Rezept",
      addBtn: "Zu Pantry hinzufügen",
      retryInputBtn: "Mit neuer Eingabe erneut versuchen",
      rejectBtn: "Verwerfen",
      tryAgain: "Erneut versuchen",
      errorTitle: "Kein Rezept erhalten",
      errorInvalidKey: "Deine Anmeldung für die eingebaute KI ist abgelaufen. Melde dich erneut an, um fortzufahren.",
      reauthHint: "Melde dich erneut mit Google an. Danach machen wir mit deinen Antworten weiter.",
      signInAgain: "Erneut anmelden",
      errorPermission: "Du hast im Moment keinen Zugriff auf die eingebaute KI. Prüfe, ob dein Konto freigegeben ist.",
      errorRateLimit: "Du hast dein tägliches Limit von 20 Rezepten erreicht.",
      errorRateLimitReset: "Dein Tageslimit wird am {date} um {time} Uhr zurückgesetzt.",
      errorTooManyRequests: "Du hast zu viele Versuche unternommen. Warte einen Moment.",
      errorUpstreamRateLimited: "Der Rezeptdienst ist gerade ausgelastet.",
      errorModelUnavailable: "Dieses Rezeptmodell ist gerade nicht verfügbar.",
      errorRequest: "Deine Anfrage ist zu lang. Kürze deine Zutaten oder Vorlieben, um fortzufahren.",
      errorServer: "Google konnte kein Rezept erstellen. Versuche es gleich noch einmal.",
      errorNetwork: "Du bist offline oder die Verbindung wurde unterbrochen. Prüfe dein Internet und versuche es erneut.",
      errorMalformed: "Die Antwort war unvollständig. Versuche es erneut.",
      retryCountdown: "Erneut versuchen in {seconds} s.",
      retryReady: "Du kannst es jetzt erneut versuchen.",
      aiNoticeTitle: "Vor der Nutzung der integrierten KI",
      aiNoticeBody: "Die integrierte KI sendet deine Antworten und deine Anmeldung über den Pantry-Server an Google Gemini. Google darf diese Daten zur Verbesserung seiner Dienste verwenden, und Personen können sie einsehen. Gib nur Gesundheitsdaten oder persönlichen Angaben ein wenn du es möchtest. Deine Rezepte werden nicht gesendet.",
      aiNoticeDisclaimer: "Von KI erstellte Rezepte dienen nur zur Information. Überprüfe vor dem Kochen immer die Zutatenetiketten.",
      aiNoticeContinue: "Weiter",
      aiNoticeCancel: "Abbrechen"
    },
    profile: {
      title: "Profil",
      googleAccount: "Google-Konto",
      guestName: "Lokaler Modus",
      guestHint: "Deine Rezepte werden nur in diesem Browser gespeichert. Melde dich an, um sie auch in Google Drive zu bewaren.",
      guestBadge: "Lokal",
      driveHint: "Deine Rezepte werden im Ordner Pantry App in deinem Google Drive gespeichert.",
      driveBadge: "Drive",
      signIn: "Mit Google anmelden",
      signInHint: "Optional. Deine lokalen Rezepte werden mit deinem Drive zusammengeführt.",
      signedIn: "Angemeldet. Lokale Rezepte wurden zusammengeführt.",
      signedInUnsaved: "Angemeldet, aber die Änderungen konnten noch nicht in Drive gespeichert werden.",
      signOut: "Abmelden",
      signOutHint: "Zurück zum lokalen Modus. Deine Rezepte bleiben in Drive.",
      signOutTitle: "Abmelden?",
      signOutText: "Du kehrst auf diesem Gerät zum lokalen Modus zurück. Deine Rezepte bleiben in Google Drive."
    },
    settings: {
      title: "Einstellungen",
      language: "Sprache",
      units: "Einheiten",
      unitsMetric: "Metrisch (g, ml, °C)",
      unitsUs: "US-Einheiten (oz, cups, °F)",
      unitsHint: "Wird verwendet, wenn Brainstorm neue Rezepte erstellt. Bestehende Rezepte werden nicht umgerechnet.",
      unitsChanged: "Einheiten aktualisiert",
      tutorial: "Einführung",
      tutorialHint: "Sieh dir die Erklärung erneut an.",
      manual: "Handbuch",
      manualHint: "Benutzerhandbuch für die App.",
      exportTitle: "Rezepte exportieren",
      exportHint: "Lade alle Rezepte als ZIP mit Textdateien herunter.",
      exportDone: "Rezepte exportiert.",
      exportEmpty: "Es gibt noch keine Rezepte zum Exportieren.",
      importTitle: "Rezepte importieren",
      importHint: "Importiere eine ZIP-Datei oder eine Textdatei mit Rezepten.",
      importDone: "{count} Rezept(e) importiert, {skipped} übersprungen.",
      importNone: "Keine Rezepte in dieser Datei gefunden.",
      importError: "Diese Datei konnte nicht gelesen werden.",
      notSorted: "Unsortiert",
      copyLabel: "Kopie",
      signOutUnsavedTitle: "Änderungen nicht gespeichert",
      signOutUnsavedText: "Deine Änderungen konnten nicht gespeichert werden. Wenn du dich jetzt abmeldest, können sie verloren gehen.",
      signOutAnyway: "Trotzdem abmelden",
      staySignedIn: "Angemeldet bleiben",
      about: "Über Pantry",
      version: "Version 1.0",
      dataLocation: "Lokal in diesem Browser oder in Google Drive, wenn du angemeldet bist.",
      signedOut: "Du wurdest abgemeldet. Pantry arbeitet jetzt lokal.",
      brainstormTitle: "Brainstormen mit KI",
      brainstormConnected: "Verbunden",
      brainstormNotConnected: "Nicht verbunden",
      brainstormConnectedHint: "Eingebaute KI ist aktiv. Anfragen laufen über einen Pantry-Server zu Google.",
      brainstormNotConnectedHint: "Nutze deinen eigenen KI-Chat oder melde dich mit Google für die eingebaute KI an.",
      disconnectBrainstorm: "Von eingebauter KI abmelden",
      disconnectBrainstormHint: "Beendet die Anmeldung für die eingebaute KI. Du kannst dich jederzeit erneut anmelden.",
      disconnectBrainstormTitle: "Von eingebauter KI abmelden?",
      disconnectBrainstormText: "Du kannst danach keine Rezepte mit der eingebauten KI erstellen, bis du dich erneut anmeldest. Deine Rezepte und deine Drive-Verbindung bleiben unverändert.",
      brainstormDisconnected: "Bei der eingebauten KI abgemeldet.",
      languageChanged: "Sprache geändert."
    },
    manual: {
      title: "Handbuch",
      introTitle: "Was ist Pantry?",
      introBody: "Pantry ist eine einfache Rezept-App. Rezepte sind reiner Text: Titel, Kategorie, Zutaten und Zubereitung. Es gibt keine Fotos.",
      startTitle: "Starten und anmelden",
      startBody: "Tippe auf den Startbildschirm, um Pantry auf diesem Gerät zu nutzen. Anmelden ist optional. Um dich mit Google anzumelden, öffne die Einstellungen über das Zahnrad oben rechts. Die Kontokarte oben zeigt, ob du lokal oder mit Google Drive arbeitest, und dort meldest du dich an oder ab. Die App nutzt den drive.file-Bereich und darf nur Dateien sehen und bearbeiten, die sie selbst erstellt hat.",
      dataTitle: "Wo sind deine Rezepte?",
      dataBody: "Deine Rezepte bleiben immer auf diesem Gerät, in diesem Browser. Nach der Anmeldung mit Google werden sie zusätzlich in deinem eigenen Google Drive gespeichert, im Ordner Pantry App, in der Datei pantry-data.json. Beim Anmelden werden lokale Rezepte und Kategorien mit deinem Drive zusammengeführt. Wenn du dich abmeldest oder deine Anmeldung abläuft, bleiben die Rezepte auf diesem Gerät. Lokale Rezepte werden nur dann mit Drive zusammengeführt, wenn sich dasselbe Google-Konto erneut anmeldet. Wenn du die Website-Daten oder dein Browserprofil löschst, verschwinden die Rezepte von diesem Gerät.",
      recipesTitle: "Rezepte verwalten",
      recipesBody: "Öffne ein Rezept und tippe auf den Stift, um Titel, Kategorie, Unterkategorie, Zutaten oder Schritte zu ändern. Um mehrere Rezepte gleichzeitig zu bearbeiten, tippe in den Kochmodus auf den Stift, wähle die Rezepte aus und verschiebe sie in eine andere Kategorie oder Unterkategorie oder lösche sie.",
      servingsTitle: "Portionen",
      servingsBody: "Beim Hinzufügen eines Rezepts wählst du selbst, für wie viele Personen es gedacht ist (standardmäßig 2). Ein Rezept öffnet mit dieser Zahl. Mit den Plus- und Minus-Schaltflächen änderst du die Portionszahl. Zahlen am Anfang einer Zutat werden sofort skaliert.",
      cookingTitle: "Kochmodus",
      cookingBody: "Der Kochmodus zeigt die Schritte nacheinander. Die Zutatenleiste oben bleibt sichtbar, damit du die Mengen während des Kochens prüfen kannst. Mit den Schaltflächen wechselst du zwischen den Schritten.",
      voiceTitle: "Sprache und Bildschirm an",
      voiceBody: "Spracherkennung nutzt die Web Speech API und funktioniert in den meisten Chromium-Browsern und in Safari, nicht in Firefox. Solange ein Rezept geöffnet ist, versucht Pantry, den Bildschirm mit der Wake Lock API anzulassen. Wenn dein Browser das nicht unterstützt, funktioniert die App trotzdem.",
      languageTitle: "Sprache",
      languageBody: "Pantry ist auf Deutsch, Niederländisch und Englisch verfügbar. Beim ersten Start wird deine Browsersprache vorgeschlagen. Du kannst die Sprache später in den Einstellungen ändern. Rezepttexte werden nicht automatisch übersetzt.",
      shoppingTitle: "Einkaufen",
      shoppingBody: "Einkaufen ist noch ein Platzhalter. Später siehst du hier pro Rezept eine Einkaufsliste, die sich automatisch an die Portionszahl anpasst.",
      brainstormTitle: "Brainstormen",
      brainstormBody: "Brainstorm nutzt Googles KI Gemini, um Rezepte aus den Zutaten vorzuschlagen, die du hast. Deine Angaben werden über einen Pantry-Server an Google gesendet. Deine gespeicherten Rezepte werden nicht mitgesendet.",
      privacyTitle: "Datenschutz und Abmelden",
      privacyBody: "Du kannst Pantry sofort nutzen, und deine Rezepte werden dann nur in diesem Browser gespeichert. Um sie in Google Drive zu speichern, melde dich über Einstellungen an. Pantry nutzt den drive.file-Bereich und sieht nur Dateien, die die App selbst erstellt. Pantry verwendet keine Analysen und zeigt keine Werbung. Deine Rezepte bleiben in diesem Browser, mit oder ohne Anmeldung. Wenn du dich abmeldest, wird der Zugriff auf dein Drive widerrufen und du kehrst zum lokalen Modus zurück, mit einer Kopie deiner Rezepte auf diesem Gerät. Deine Rezepte bleiben auch in Google Drive. Jeder, der diesen Browser nutzt, kann diese Kopie sehen. Melde dich daher auf gemeinsam genutzten Geräten ab und lösche die Website-Daten, wenn du fertig bist. Lokale Rezepte werden nur dann mit Drive zusammengeführt, wenn sich dasselbe Google-Konto erneut anmeldet. Die eingebaute KI in Brainstorm nutzt jedoch einen Pantry-Server: Bei einer Rezeptanfrage werden deine Brainstorm-Angaben und dein Anmelde-Token an diesen Server gesendet. Der Server prüft, ob du ein freigegebener Tester bist, und leitet die Anfrage an Google weiter. Deine Rezepte werden nicht mitgesendet. Du kannst den Zugriff jederzeit in deinem Google-Konto widerrufen.",      
      version: "Pantry 1.0 — statische Rezept-App"
    },
    errors: {
      authFailed: "Anmeldung fehlgeschlagen.",
      authDenied: "Anmeldung abgebrochen.",
      driveLoad: "Deine Rezepte konnten nicht geladen werden.",
      localSave: "Deine Änderungen konnten in diesem Browser nicht gespeichert werden.",
      sessionExpired: "Deine Sitzung ist abgelaufen. Melde dich erneut an, um fortzufahren.",
      storageCorrupt: "Die Daten in Google Drive konnten nicht gelesen werden."
    }
  }
};

/* -------------------------------------------------------------------------
 * Static content structures
 * ---------------------------------------------------------------------- */

const TUTORIAL_STEPS = [
  { icon: "pot", title: "tutorial.step1Title", text: "tutorial.step1Text" },
  { icon: "user", title: "tutorial.step2Title", text: "tutorial.step2Text" },
  { icon: "play", title: "tutorial.step3Title", text: "tutorial.step3Text" },
  { icon: "hat", title: "tutorial.step4Title", text: "tutorial.step4Text" }
];

const MANUAL_SECTIONS = [
  { id: "intro", title: "manual.introTitle", body: "manual.introBody" },
  { id: "start", title: "manual.startTitle", body: "manual.startBody" },
  { id: "data", title: "manual.dataTitle", body: "manual.dataBody" },
  { id: "recipes", title: "manual.recipesTitle", body: "manual.recipesBody" },
  { id: "servings", title: "manual.servingsTitle", body: "manual.servingsBody" },
  { id: "cooking", title: "manual.cookingTitle", body: "manual.cookingBody" },
  { id: "voice", title: "manual.voiceTitle", body: "manual.voiceBody" },
  { id: "language", title: "manual.languageTitle", body: "manual.languageBody" },
  { id: "shopping", title: "manual.shoppingTitle", body: "manual.shoppingBody" },
  { id: "brainstorm", title: "manual.brainstormTitle", body: "manual.brainstormBody" },
  { id: "privacy", title: "manual.privacyTitle", body: "manual.privacyBody" }
];

/* -------------------------------------------------------------------------
 * Categories and subcategories
 * ---------------------------------------------------------------------- */

export const CATEGORY_KEYS = ["breakfast", "lunch", "dinner", "dessert", "snack"];
export const CATEGORY_FALLBACK = "not sorted";

const SUBCATEGORY_KEYS = {
  breakfast: ["meat", "fish", "vegetarian", "vegan"],
  lunch: ["meat", "fish", "vegetarian", "vegan"],
  dinner: ["meat", "fish", "vegetarian", "vegan"],
  snack: ["sweet", "savory"],
  dessert: ["sweet", "savory"]
};

function buildCategoryAliases() {
  const aliases = new Map();
  for (const dictionary of Object.values(STRINGS)) {
    for (const [key, label] of Object.entries(dictionary.categories || {})) {
      const category = key === "notSorted" ? CATEGORY_FALLBACK : key;
      aliases.set(key.toLowerCase(), category);
      aliases.set(String(label).toLowerCase(), category);
    }
  }
  aliases.set("toetje", "dessert");
  aliases.set(CATEGORY_FALLBACK, CATEGORY_FALLBACK);
  return aliases;
}

function buildSubcategoryAliases() {
  const aliases = new Map();
  for (const dictionary of Object.values(STRINGS)) {
    for (const [key, label] of Object.entries(dictionary.subcategories || {})) {
      aliases.set(key.toLowerCase(), key);
      aliases.set(String(label).toLowerCase(), key);
    }
  }
  return aliases;
}

const CATEGORY_ALIASES = buildCategoryAliases();
const SUBCATEGORY_ALIASES = buildSubcategoryAliases();

/** Map any historical category label to a fixed category key. */
export function migrateCategory(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return CATEGORY_FALLBACK;
  return CATEGORY_ALIASES.get(raw) || CATEGORY_FALLBACK;
}

/** Map a subcategory label to its key, but only when valid for the category. */
export function migrateSubcategory(category, value) {
  const parent = migrateCategory(category);
  const allowed = SUBCATEGORY_KEYS[parent] || [];
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "";

  const key = SUBCATEGORY_ALIASES.get(raw) || raw;
  return allowed.includes(key) ? key : "";
}

export function categoryForMeal(mealType) {
  const key = String(mealType || "").trim().toLowerCase();
  return CATEGORY_KEYS.includes(key) ? key : CATEGORY_FALLBACK;
}

/** Category used when the meal type is missing or invalid. */
export const DEFAULT_RECIPE_CATEGORY = "dinner";

/**
 * Resolve where a generated recipe is saved. The meal type is required, so a
 * valid meal always determines the category; anything else falls back.
 */
export function resolveRecipeCategory(mealType) {
  const meal = String(mealType || "").trim().toLowerCase();
  return CATEGORY_KEYS.includes(meal) ? meal : DEFAULT_RECIPE_CATEGORY;
}

export function subcategoryKeys(category) {
  const key = migrateCategory(category);
  return [...(SUBCATEGORY_KEYS[key] || [])];
}

export function categoryLabel(value, language = current) {
  const category = migrateCategory(value);
  const key = category === CATEGORY_FALLBACK ? "notSorted" : category;
  const lang = normalizeLanguage(language);
  return STRINGS[lang]?.categories?.[key]
    || STRINGS.en.categories[key]
    || category;
}

export function subcategoryLabel(value, language = current) {
  const key = String(value || "").trim().toLowerCase();
  if (!SUBCATEGORY_ALIASES.has(key)) return "";
  const normalized = SUBCATEGORY_ALIASES.get(key);
  const lang = normalizeLanguage(language);
  return STRINGS[lang]?.subcategories?.[normalized]
    || STRINGS.en.subcategories[normalized]
    || "";
}

/** The add/edit form always opens with one of the five selectable categories. */
export function resolveFormCategory(value) {
  const key = migrateCategory(value);
  return CATEGORY_KEYS.includes(key) ? key : CATEGORY_KEYS[0];
}

/** Keep a form subcategory only when it belongs to the selected category. */
export function resolveFormSubcategory(category, value) {
  return migrateSubcategory(category, value);
}

/** Tapping the active subcategory chip clears it. */
export function toggleFormSubcategory(category, currentValue, tappedValue) {
  const current = resolveFormSubcategory(category, currentValue);
  const tapped = resolveFormSubcategory(category, tappedValue);
  if (!tapped) return current;
  return current === tapped ? "" : tapped;
}

/* -------------------------------------------------------------------------
 * Language helpers
 * ---------------------------------------------------------------------- */

let current = "en";

export function normalizeLanguage(code) {
  const raw = String(code || "").toLowerCase();
  if (raw.startsWith("nl")) return "nl";
  if (raw.startsWith("de")) return "de";
  return "en";
}

export function isSupportedLocale(locale) {
  const raw = String(locale || "").toLowerCase();
  return raw.startsWith("nl") || raw.startsWith("en") || raw.startsWith("de");
}

export function detectLanguage(googleLocale, fallback = "en") {
  const raw = String(googleLocale || "").toLowerCase();
  if (raw.startsWith("nl")) return "nl";
  if (raw.startsWith("en")) return "en";
  if (raw.startsWith("de")) return "de";
  return normalizeLanguage(fallback);
}

export function setLanguage(code) {
  current = normalizeLanguage(code);
  if (typeof document !== "undefined") {
    document.documentElement.lang = current;
  }
}

export function getLanguage() {
  return current;
}

export function getLanguageMeta(code = current) {
  const normalized = normalizeLanguage(code);
  return LANGUAGES.find((item) => item.code === normalized) || LANGUAGES[1];
}

export function languageLabel(code, uiLanguage = current) {
  const normalized = normalizeLanguage(code);
  return LANGUAGE_LABELS[normalizeLanguage(uiLanguage)]?.[normalized]
    || getLanguageMeta(normalized).nativeName;
}

function getByPath(object, path) {
  return String(path || "")
    .split(".")
    .reduce((value, part) => (value && typeof value === "object" ? value[part] : undefined), object);
}

export function t(key, variables = {}) {
  const value = getByPath(STRINGS[current], key) ?? getByPath(STRINGS.en, key);
  if (typeof value !== "string") return key;
  return value.replace(/\{(\w+)\}/g, (_, name) => (
    variables[name] !== undefined ? String(variables[name]) : `{${name}}`
  ));
}

export function servingsLabel(count) {
  const amount = Math.max(1, Number(count) || 1);
  return amount === 1 ? t("cooking.servingsOne") : t("cooking.servingsOther", { count: amount });
}

export function getTutorial() {
  return TUTORIAL_STEPS;
}

export function getManual() {
  return MANUAL_SECTIONS;
}

export function getVoiceCommands(language = current) {
  return VOICE_COMMANDS[normalizeLanguage(language)] || VOICE_COMMANDS.en;
}
