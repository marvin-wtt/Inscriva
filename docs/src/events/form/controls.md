# Editor controls

Everything Inscriva adds to the form editor, where to find it and what each
option does. The other pages in this section explain the ideas behind them;
this one is the reference for the controls themselves. For the controls that
come with SurveyJS, see its
[end-user guide](https://surveyjs.io/survey-creator/documentation/end-user-guide/user-interface).

## The toolbar

| Control              | Where                                                                                   | What it does                                                                                                            |
| -------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Editor mode**      | Toolbar, icon with signal bars                                                          | Switches between _Simple_, _Standard_ and _Expert_. See [Editor modes](./#editor-modes)                                 |
| **Form check**       | Toolbar, shown while there are hints                                                    | Lists everything the form leaves open, with its count: _Form check · 3 hints_. See [Form check](./data-tags#form-check) |
| **Preview as group** | Toolbar of the _Preview_ and _Theme_ tabs, with a flag; events with several groups only | Fills the preview in as that group: its organizer, prices and files                                                     |

## The _Registration_ toolbox category

In the toolbox (the list of question types), the _Registration_ category holds
the [built-in questions](./questions): **Address**, **Country**, **Date of
birth** and **Role**. They're also available in Simple mode.

## The _Registration_ tab

Select a question and open the _Registration_ tab of its settings. It exists in
Standard and Expert mode; a setting only appears on questions it applies to.

| Setting                      | Appears on                                                                           | Options                                                                     | What it does                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Data Tag**                 | Every question except HTML and image blocks                                          | The tags that fit the question type; an _Expression_ is offered all of them | Tells Inscriva what the answer means. See [Data tags](./data-tags)                                                                             |
| **Match with group**         | _Country_ and _Address_ questions (also in Simple mode)                              | _Strict – group's country_, _Warn when different_, _Free_                   | How the answer relates to the registrant's group. See [Country](./questions#country)                                                           |
| **Price**                    | Yes/No questions tagged _Affects the price_                                          | An amount; negative for a discount                                          | Added to the total when answered yes. See [Prices](./prices)                                                                                   |
| **Privacy category**         | Every question                                                                       | The data categories of the privacy information                              | Declares what personal data the question collects. See [Privacy categories](./privacy#privacy-categories)                                      |
| **Keep as proof**            | Every question                                                                       | On or off                                                                   | Stores the question's wording and answer with each registration. See [Keeping proof](./privacy#keeping-proof)                                  |
| **Privacy consent**          | Yes/No questions with _Keep as proof_ on                                             | On or off                                                                   | Makes the question a consent under data protection law, not for accepting rules or terms. See [Consent questions](./privacy#consent-questions) |
| **Consent purpose**          | Yes/No questions with _Privacy consent_ on                                           | The purposes that can be asked for as consent                               | What the consent is for. _Sending our newsletter_ lets agreeing registrants be imported into a newsletter                                      |
| **Covers sensitive answers** | Yes/No questions with _Privacy consent_ on, while the form tags a sensitive category | The sensitive categories the form asks for                                  | Which sensitive answers need this consent. See [Consent questions](./privacy#consent-questions)                                                |

Hover the label of a setting to see its explanation in the editor itself.

### Privacy categories to choose from

_Name_, _Date of birth_, _Gender_, _Nationality_, _Contact details (email,
phone)_, _Parent or guardian contact details_, _Postal address_, _Emergency
contact_, _Identity or travel document details_, _Insurance details_, _Payment
details_, _Photographs_, _Dietary requirements_ and the sensitive ones:
**_Health information_, _Disability and support needs_, _Allergies_,
_Medication_ and _Religious affiliation_**.

## Settings outside the _Registration_ tab

| Setting                  | Where                                                                                                                    | What it does                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| **Price** of a choice    | The _Choices_ table of a radio group, dropdown, checkbox or tag box tagged _Affects the price_: a _Price_ column appears | Added to the total while the choice is selected                                                                  |
| **Role choices**         | The _Choices_ settings of the _Role_ question                                                                            | Adds roles of your own (_Cook_, _Driver_) or renames _Participant_ and _Counselor_. See [Role](./questions#role) |
| **Total amount**         | Form settings, _Navigation_ (also in Simple mode)                                                                        | When the form shows the total: _When not zero_, _Always_, _Never_. See [Prices](./prices#the-total-in-the-form)  |
| **Complete button text** | Form settings, _Navigation_                                                                                              | Replaces the submit button's text. See [The submit button](./#the-submit-button)                                 |

## Notes in question boxes

On the design surface, Inscriva writes notes into the box of each question
concerned. They update every time the form is saved.

**Hints about data tags**, with a button that fixes them:

| Note says, for example                                                       | Button            |
| ---------------------------------------------------------------------------- | ----------------- |
| _Not required: registrations may come without a first name._                 | _Make required_   |
| _Hidden: this question never collects the email address._                    | _Show_            |
| _Shown only under a condition: …_                                            | _Edit condition_  |
| _In a dynamic panel that may stay empty: …_                                  | _Set minimum_     |
| _Never read: an earlier question with the same data tag is always answered._ | _Remove tag_      |
| _The "Name" tag fills no column. …_                                          | _Change data tag_ |

These are hints: the form works without fixing them.

**Privacy messages**, which do stop registrations until fixed:

| Message                                                                                 | Button                  |
| --------------------------------------------------------------------------------------- | ----------------------- |
| _Add "Health information" to the privacy information. Until then, nobody can register._ | _Open privacy settings_ |
| _Add a consent question for "Health information". Until then, nobody can register._     | _Add consent question_  |

A required question in a consent-based category gets an informational note
instead: registering then depends on consent. See
[Privacy in the form](./privacy#good-to-know).

**In Simple mode**, a question or page with a condition shows a badge: _Has
conditions — edit them in Standard mode_.

## Locked controls

With [restricted access](./changing), these controls are read-only or gone:

- a question's _Name_ and _Data Tag_;
- every question type in the toolbox except _Panel_;
- deleting and copying questions, and removing table columns;
- the _JSON Editor_ tab.

The form check then says that tags are locked, instead of offering to change
them.
