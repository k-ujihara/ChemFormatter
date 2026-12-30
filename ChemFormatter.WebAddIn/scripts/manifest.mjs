// Creates the add-in only manifest. It is generated because it repeats the texts and buttons for each application.
export const ID = "8f0a3c52-6d1e-4b7a-9c35-2e7f41b8d960";
const REPOSITORY = "https://github.com/k-ujihara/ChemFormatter";
const LOCALES = { ja: "ja-JP", it: "it-IT" };

const BUTTONS = [
  { action: "subDigits", text: "TextSubDigitsChange", icon: "RDigitChanger", example: "R1 → R₁ → R¹ → R1" },
  { action: "chemFormula", text: "TextChemFormula", icon: "ChemFormula", example: "CH3OH → CH₃OH" },
  { action: "ionFormula", text: "TextIonFormula", icon: "IonFormula", example: "SO42- → SO₄²⁻" },
  { action: "chemName", text: "TextChemName", icon: "ChemName", example: "tert-butyl, (E)-, L-" },
  { action: "citation", text: "TextCitation", icon: "Journal", example: "J. Am. Chem. Soc. 2017, 123, 1." },
  { action: "opticalRotation", text: "TextOpticalRotation", icon: "alphaD", example: "[a]D20 +25.5 (c 1.5)" },
  { action: "styleAsChar", text: "TextStyleAsChar", icon: "StyleAsChar", example: "CHCl₃, ¹³C", except: ["Workbook"] },
  { action: "nmr", text: "TextNMRSpec", icon: "NMRSpectrum", example: "1.55 (3H, d, J = 1.3 Hz)", except: ["Workbook", "Presentation"] },
];
const NMR_FORMATS = {
  IPJC: "1H, d, 𝐽 = 7.3 Hz", PJIC: "d, 𝐽 = 7.3 Hz, 1H",
  PlainIPJC: "1H, d, J = 7.3 Hz", PlainPJIC: "d, J = 7.3 Hz, 1H",
};
const HOSTS = ["Document", "Workbook", "Presentation"];

const xml = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/** @param strings texts by language and key @param baseUrl HTTPS URL ending with "/" */
export function createManifest({ baseUrl, version, strings }) {
  const url = path => xml(new URL(path, baseUrl).href);
  const supertip = (title, description) => `<Supertip><Title resid="${title}"/><Description resid="${description}"/></Supertip>`;
  const icon = name => `<Icon>${[16, 32, 80].map(size => `<bt:Image size="${size}" resid="${name}.${size}"/>`).join("")}</Icon>`;
  const execute = name => `<Action xsi:type="ExecuteFunction"><FunctionName>${name}</FunctionName></Action>`;

  const button = ({ action, icon: image }) => `
                  <Control xsi:type="Button" id="CF.${action}">
                    <Label resid="${action}.Label"/>
                    ${supertip(`${action}.Label`, `${action}.Tip`)}
                    ${icon(image)}
                    ${execute(action)}
                  </Control>`;
  const nmrFormatMenu = `
                  <Control xsi:type="Menu" id="CF.nmrFormat">
                    <Label resid="nmrFormat.Label"/>
                    ${supertip("nmrFormat.Label", "nmrFormat.Tip")}
                    ${icon("NMRSpectrum")}
                    <Items>${Object.keys(NMR_FORMATS).map(name => `
                      <Item id="CF.nmrFormat${name}">
                        <Label resid="${name}.Label"/>
                        ${supertip(`${name}.Label`, "nmrFormat.Tip")}
                        ${execute(`nmrFormat${name}`)}
                      </Item>`).join("")}
                    </Items>
                  </Control>`;
  const host = type => `
      <Host xsi:type="${type}">
        <DesktopFormFactor>
          <FunctionFile resid="Commands.Url"/>
          <ExtensionPoint xsi:type="PrimaryCommandSurface">
            <CustomTab id="CF.Tab">
              <Group id="CF.Group">
                <Label resid="App.Name"/>
                ${icon("ChemFormatter")}${BUTTONS.filter(b => !b.except?.includes(type)).map(button).join("")}${type === "Document" ? nmrFormatMenu : ""}
                <Control xsi:type="Button" id="CF.taskpane">
                  <Label resid="App.Name"/>
                  ${supertip("App.Name", "App.Tip")}
                  ${icon("ChemFormatter")}
                  <Action xsi:type="ShowTaskpane"><TaskpaneId>CF.Taskpane</TaskpaneId><SourceLocation resid="Taskpane.Url"/></Action>
                </Control>
              </Group>
              <Label resid="App.Name"/>
            </CustomTab>
          </ExtensionPoint>
        </DesktopFormFactor>
      </Host>`;

  const string = (id, key) => {
    const overrides = Object.entries(LOCALES).filter(([language]) => strings[language]?.[key])
      .map(([language, locale]) => `<bt:Override Locale="${locale}" Value="${xml(strings[language][key])}"/>`).join("");
    return `
        <bt:String id="${id}" DefaultValue="${xml(strings.en[key])}">${overrides}</bt:String>`;
  };
  const constant = (id, value) => `
        <bt:String id="${id}" DefaultValue="${xml(value)}"/>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Created by scripts/manifest.mjs. -->
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0" xsi:type="TaskPaneApp">
  <Id>${ID}</Id>
  <Version>${version}.0</Version>
  <ProviderName>Ujihara</ProviderName>
  <DefaultLocale>en-US</DefaultLocale>
  <DisplayName DefaultValue="ChemFormatter"/>
  <Description DefaultValue="Formats chemical formulas, compound names, journal references, and NMR data.">
    <Override Locale="ja-JP" Value="化学式、化合物名、文献、NMR データの書式を整えます。"/>
  </Description>
  <IconUrl DefaultValue="${url("icons/ChemFormatter-32.png")}"/>
  <HighResolutionIconUrl DefaultValue="${url("icons/ChemFormatter-64.png")}"/>
  <SupportUrl DefaultValue="${REPOSITORY}/issues"/>
  <Hosts>${HOSTS.map(name => `
    <Host Name="${name}"/>`).join("")}
  </Hosts>
  <DefaultSettings>
    <SourceLocation DefaultValue="${url("taskpane.html")}"/>
  </DefaultSettings>
  <Permissions>ReadWriteDocument</Permissions>
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
    <Hosts>${HOSTS.map(host).join("")}
    </Hosts>
    <Resources>
      <bt:Images>${["ChemFormatter", ...BUTTONS.map(b => b.icon)].flatMap(name => [16, 32, 80].map(size => `
        <bt:Image id="${name}.${size}" DefaultValue="${url(`icons/${name}-${size}.png`)}"/>`)).join("")}
      </bt:Images>
      <bt:Urls>
        <bt:Url id="Commands.Url" DefaultValue="${url("commands.html")}"/>
        <bt:Url id="Taskpane.Url" DefaultValue="${url("taskpane.html")}"/>
      </bt:Urls>
      <bt:ShortStrings>${constant("App.Name", "ChemFormatter")}${BUTTONS.map(b => string(`${b.action}.Label`, b.text)).join("")}${string("nmrFormat.Label", "TextNMRFormat")}${Object.entries(NMR_FORMATS).map(([name, label]) => constant(`${name}.Label`, label)).join("")}
      </bt:ShortStrings>
      <bt:LongStrings>${string("App.Tip", "TextAboutTitle")}${BUTTONS.map(b => constant(`${b.action}.Tip`, b.example)).join("")}${string("nmrFormat.Tip", "TextNMRFormat")}
      </bt:LongStrings>
    </Resources>
  </VersionOverrides>
</OfficeApp>
`;
}
