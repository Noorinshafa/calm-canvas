// Address rules for the countries the shop ships to (src/config/countries.js):
// whether the checkout asks for a state/province, what the postal code is
// called, whether it is required and what it looks like.
//
// Source: Google's address metadata (libaddressinput, the data Chrome's
// autofill and Android use; read 9 Dec 2026 from the google-i18n-address
// package). Shopify's checkout follows the same rules: the US asks for a
// State and ZIP code, Canada a Province and Postal code, Italy and Spain a
// Province, Ireland a County and an Eircode, the UK a Postcode, and the other
// European countries only a postal code.
//
// One difference from Google on purpose: a postal code is required for every
// country except Ireland, because Printify sends the parcel with it and
// carriers need it (Google marks it optional for a few small countries).
// Ireland's Eircode stays optional, as on Shopify.
//
// Plain JavaScript with no browser or React code, so the checkout page
// (src/components/pages/Checkout.jsx) and the server
// (api/create-checkout-session.js) use exactly the same rules.

const US_REGIONS = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AS", "American Samoa"],
  ["AZ", "Arizona"], ["AR", "Arkansas"], ["AA", "Armed Forces (AA)"],
  ["AE", "Armed Forces (AE)"], ["AP", "Armed Forces (AP)"],
  ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"],
  ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"],
  ["GA", "Georgia"], ["GU", "Guam"], ["HI", "Hawaii"], ["ID", "Idaho"],
  ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"],
  ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"],
  ["MH", "Marshall Islands"], ["MD", "Maryland"], ["MA", "Massachusetts"],
  ["MI", "Michigan"], ["FM", "Micronesia"], ["MN", "Minnesota"],
  ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"],
  ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"],
  ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"],
  ["NC", "North Carolina"], ["ND", "North Dakota"],
  ["MP", "Northern Mariana Islands"], ["OH", "Ohio"], ["OK", "Oklahoma"],
  ["OR", "Oregon"], ["PW", "Palau"], ["PA", "Pennsylvania"],
  ["PR", "Puerto Rico"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"],
  ["VT", "Vermont"], ["VI", "Virgin Islands"], ["VA", "Virginia"],
  ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
];

const CA_REGIONS = [
  ["AB", "Alberta"], ["BC", "British Columbia"], ["MB", "Manitoba"],
  ["NB", "New Brunswick"], ["NL", "Newfoundland and Labrador"],
  ["NT", "Northwest Territories"], ["NS", "Nova Scotia"], ["NU", "Nunavut"],
  ["ON", "Ontario"], ["PE", "Prince Edward Island"], ["QC", "Quebec"],
  ["SK", "Saskatchewan"], ["YT", "Yukon"],
];

const IE_REGIONS = [
  "Co. Carlow", "Co. Cavan", "Co. Clare", "Co. Cork", "Co. Donegal",
  "Co. Dublin", "Co. Galway", "Co. Kerry", "Co. Kildare", "Co. Kilkenny",
  "Co. Laois", "Co. Leitrim", "Co. Limerick", "Co. Longford", "Co. Louth",
  "Co. Mayo", "Co. Meath", "Co. Monaghan", "Co. Offaly", "Co. Roscommon",
  "Co. Sligo", "Co. Tipperary", "Co. Waterford", "Co. Westmeath",
  "Co. Wexford", "Co. Wicklow",
];

const IT_REGIONS = [
  ["AG", "Agrigento"], ["AL", "Alessandria"], ["AN", "Ancona"],
  ["AO", "Aosta"], ["AR", "Arezzo"], ["AP", "Ascoli Piceno"], ["AT", "Asti"],
  ["AV", "Avellino"], ["BA", "Bari"], ["BT", "Barletta-Andria-Trani"],
  ["BL", "Belluno"], ["BN", "Benevento"], ["BG", "Bergamo"], ["BI", "Biella"],
  ["BO", "Bologna"], ["BZ", "Bolzano"], ["BS", "Brescia"], ["BR", "Brindisi"],
  ["CA", "Cagliari"], ["CL", "Caltanissetta"], ["CB", "Campobasso"],
  ["CE", "Caserta"], ["CT", "Catania"], ["CZ", "Catanzaro"], ["CH", "Chieti"],
  ["CO", "Como"], ["CS", "Cosenza"], ["CR", "Cremona"], ["KR", "Crotone"],
  ["CN", "Cuneo"], ["EN", "Enna"], ["FM", "Fermo"], ["FE", "Ferrara"],
  ["FI", "Firenze"], ["FG", "Foggia"], ["FC", "Forlì-Cesena"],
  ["FR", "Frosinone"], ["GE", "Genova"], ["GO", "Gorizia"], ["GR", "Grosseto"],
  ["IM", "Imperia"], ["IS", "Isernia"], ["AQ", "L'Aquila"],
  ["SP", "La Spezia"], ["LT", "Latina"], ["LE", "Lecce"], ["LC", "Lecco"],
  ["LI", "Livorno"], ["LO", "Lodi"], ["LU", "Lucca"], ["MC", "Macerata"],
  ["MN", "Mantova"], ["MS", "Massa-Carrara"], ["MT", "Matera"],
  ["ME", "Messina"], ["MI", "Milano"], ["MO", "Modena"],
  ["MB", "Monza e Brianza"], ["NA", "Napoli"], ["NO", "Novara"],
  ["NU", "Nuoro"], ["OR", "Oristano"], ["PD", "Padova"], ["PA", "Palermo"],
  ["PR", "Parma"], ["PV", "Pavia"], ["PG", "Perugia"],
  ["PU", "Pesaro e Urbino"], ["PE", "Pescara"], ["PC", "Piacenza"],
  ["PI", "Pisa"], ["PT", "Pistoia"], ["PN", "Pordenone"], ["PZ", "Potenza"],
  ["PO", "Prato"], ["RG", "Ragusa"], ["RA", "Ravenna"],
  ["RC", "Reggio Calabria"], ["RE", "Reggio Emilia"], ["RI", "Rieti"],
  ["RN", "Rimini"], ["RM", "Roma"], ["RO", "Rovigo"], ["SA", "Salerno"],
  ["SS", "Sassari"], ["SV", "Savona"], ["SI", "Siena"], ["SR", "Siracusa"],
  ["SO", "Sondrio"], ["SU", "Sud Sardegna"], ["TA", "Taranto"],
  ["TE", "Teramo"], ["TR", "Terni"], ["TO", "Torino"], ["TP", "Trapani"],
  ["TN", "Trento"], ["TV", "Treviso"], ["TS", "Trieste"], ["UD", "Udine"],
  ["VA", "Varese"], ["VE", "Venezia"], ["VB", "Verbano-Cusio-Ossola"],
  ["VC", "Vercelli"], ["VR", "Verona"], ["VV", "Vibo Valentia"],
  ["VI", "Vicenza"], ["VT", "Viterbo"],
];

const ES_REGIONS = [
  "Álava", "Albacete", "Alicante", "Almería", "Asturias", "Ávila", "Badajoz",
  "Barcelona", "Burgos", "Cáceres", "Cádiz", "Cantabria", "Castellón", "Ceuta",
  "Ciudad Real", "Córdoba", "Cuenca", "Girona", "Granada", "Guadalajara",
  "Guipúzcoa", "Huelva", "Huesca", "Islas Baleares", "Jaén", "La Coruña",
  "La Rioja", "Las Palmas", "León", "Lérida", "Lugo", "Madrid", "Málaga",
  "Melilla", "Murcia", "Navarra", "Ourense", "Palencia", "Pontevedra",
  "Salamanca", "Santa Cruz de Tenerife", "Segovia", "Sevilla", "Soria",
  "Tarragona", "Teruel", "Toledo", "Valencia", "Valladolid", "Vizcaya",
  "Zamora", "Zaragoza",
];

// Postal code patterns (Google's, matched against the whole code after it is
// tidied by normalizePostalCode). `prefix` is a country prefix some people
// type in front of the code, e.g. "CH-8001"; it is accepted and removed.
const POSTAL = {
  US: { re: /^\d{5}(?:-\d{4})?$/, example: "10001" },
  GB: {
    re: /^(?:GIR 0AA|(?:AB|AL|B|BA|BB|BD|BF|BH|BL|BN|BR|BS|BT|BX|CA|CB|CF|CH|CM|CO|CR|CT|CV|CW|DA|DD|DE|DG|DH|DL|DN|DT|DY|E|EC|EH|EN|EX|FK|FY|G|GL|GY|GU|HA|HD|HG|HP|HR|HS|HU|HX|IG|IM|IP|IV|JE|KA|KT|KW|KY|L|LA|LD|LE|LL|LN|LS|LU|M|ME|MK|ML|N|NE|NG|NN|NP|NR|NW|OL|OX|PA|PE|PH|PL|PO|PR|RG|RH|RM|S|SA|SE|SG|SK|SL|SM|SN|SO|SP|SR|SS|ST|SW|SY|TA|TD|TF|TN|TQ|TR|TS|TW|UB|W|WA|WC|WD|WF|WN|WR|WS|WV|YO|ZE)\d[\dA-Z]? \d[ABD-HJLN-UW-Z]{2}|BFPO ?\d{1,4})$/,
    example: "SW1A 1AA",
  },
  CA: { re: /^[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] \d[ABCEGHJ-NPRSTV-Z]\d$/, example: "K1A 0B1" },
  AT: { re: /^\d{4}$/, example: "1010" },
  BE: { re: /^\d{4}$/, example: "1000" },
  BG: { re: /^\d{4}$/, example: "1000" },
  HR: { re: /^\d{5}$/, example: "10000", prefix: "HR" },
  CY: { re: /^\d{4}$/, example: "1010" },
  CZ: { re: /^\d{3} ?\d{2}$/, example: "110 00" },
  DK: { re: /^\d{4}$/, example: "1566" },
  EE: { re: /^\d{5}$/, example: "10111" },
  FI: { re: /^\d{5}$/, example: "00100", prefix: "FI" },
  FR: { re: /^\d{2} ?\d{3}$/, example: "75001" },
  DE: { re: /^\d{5}$/, example: "10115" },
  GR: { re: /^\d{3} ?\d{2}$/, example: "105 57" },
  HU: { re: /^\d{4}$/, example: "1051" },
  IS: { re: /^\d{3}$/, example: "101" },
  IE: { re: /^[\dA-Z]{3} ?[\dA-Z]{4}$/, example: "D02 X285" },
  IT: { re: /^\d{5}$/, example: "00144" },
  LV: { re: /^(?:LV-)?\d{4}$/, example: "LV-1050" },
  LT: { re: /^\d{5}$/, example: "01100", prefix: "LT" },
  LU: { re: /^\d{4}$/, example: "1009", prefix: "L" },
  MT: { re: /^[A-Z]{3} ?\d{2,4}$/, example: "VLT 1117" },
  NL: { re: /^[1-9]\d{3} ?(?:[A-RT-Z][A-Z]|S[BCE-RT-Z])$/, example: "1012 AB" },
  NO: { re: /^\d{4}$/, example: "0150" },
  PL: { re: /^\d{2}-\d{3}$/, example: "00-950" },
  PT: { re: /^\d{4}-\d{3}$/, example: "1100-148" },
  RO: { re: /^\d{6}$/, example: "010011" },
  SK: { re: /^\d{3} ?\d{2}$/, example: "811 01" },
  SI: { re: /^\d{4}$/, example: "1000", prefix: "SI" },
  ES: { re: /^\d{5}$/, example: "28013" },
  SE: { re: /^\d{3} ?\d{2}$/, example: "111 22", prefix: "SE" },
  CH: { re: /^\d{4}$/, example: "8001", prefix: "CH" },
};

// Countries whose checkout asks for a state, province or county.
// `regions` items are [value sent with the order, name shown] or just a name
// (when the two are the same). `required` follows Google's rules.
const REGION_FIELDS = {
  US: { label: "State", regions: US_REGIONS, required: true },
  CA: { label: "Province", regions: CA_REGIONS, required: true },
  IT: { label: "Province", regions: IT_REGIONS, required: true },
  ES: { label: "Province", regions: ES_REGIONS, required: true },
  IE: { label: "County", regions: IE_REGIONS, required: false },
};

const POSTAL_LABELS = { US: "ZIP code", GB: "Postcode", IE: "Eircode" };

// "State" -> "state" for use inside a sentence; "ZIP code" and "Eircode" keep
// their capitals.
function inSentence(label) {
  if (/^[A-Z]{2}/.test(label) || label === "Eircode") return label;
  return label.charAt(0).toLowerCase() + label.slice(1);
}

function asPair(item) {
  return Array.isArray(item) ? item : [item, item];
}

// What the checkout should ask for, for one country code ("US", "DE", ...).
//   region       null when the country has no state/province field, otherwise
//                { label, required, options: [{ value, name }] }
//   postal       { label, required, example }
export function addressFieldsFor(countryCode) {
  const regionField = REGION_FIELDS[countryCode];
  const postal = POSTAL[countryCode];

  return {
    region: regionField
      ? {
          label: regionField.label,
          required: regionField.required,
          options: regionField.regions.map((item) => {
            const [value, name] = asPair(item);
            return { value, name };
          }),
        }
      : null,
    postal: {
      label: POSTAL_LABELS[countryCode] || "Postal code",
      required: countryCode !== "IE",
      example: postal?.example || "",
    },
  };
}

// Tidies a postal code the way it is written on parcels: capitals, single
// spaces, an optional country prefix removed ("CH-8001" -> "8001"), and the
// usual space or hyphen added when it was left out ("SW1A1AA" -> "SW1A 1AA",
// "00950" -> "00-950" in Poland).
export function normalizePostalCode(countryCode, value) {
  let code = String(value || "").trim().toUpperCase().replace(/\s+/g, " ");
  const prefix = POSTAL[countryCode]?.prefix;

  if (prefix && code.startsWith(prefix)) {
    const rest = code.slice(prefix.length).replace(/^[- ]/, "");
    if (/^\d/.test(rest)) code = rest;
  }

  if (countryCode === "LV") code = code.replace(/^LV[ -]?(?=\d{4}$)/, "LV-");
  if (countryCode === "GB" && /^[A-Z0-9]{5,7}$/.test(code) && !code.startsWith("BFPO")) {
    code = `${code.slice(0, -3)} ${code.slice(-3)}`;
  }
  if (countryCode === "CA" && /^[A-Z0-9]{6}$/.test(code)) code = `${code.slice(0, 3)} ${code.slice(3)}`;
  if (countryCode === "NL" && /^\d{4}[A-Z]{2}$/.test(code)) code = `${code.slice(0, 4)} ${code.slice(4)}`;
  if (countryCode === "US" && /^\d{9}$/.test(code)) code = `${code.slice(0, 5)}-${code.slice(5)}`;
  if (countryCode === "US") code = code.replace(/^(\d{5}) (\d{4})$/, "$1-$2");
  if (countryCode === "PL" && /^\d{5}$/.test(code)) code = `${code.slice(0, 2)}-${code.slice(2)}`;
  if (countryCode === "PT" && /^\d{7}$/.test(code)) code = `${code.slice(0, 4)}-${code.slice(4)}`;

  return code;
}

// Checks the state/province and postal code for a country. Returns
// { errors, region, postalCode }: `errors` has a message for each field that
// is wrong ({} when both are fine), `region` is the value to send with the
// order ("" when the country has none or it was left out) and `postalCode`
// is the tidied code.
export function checkRegionAndPostal(countryCode, regionValue, postalValue) {
  const fields = addressFieldsFor(countryCode);
  const errors = {};

  let region = "";
  if (fields.region) {
    const wanted = String(regionValue || "").trim();
    const match = fields.region.options.find((option) => option.value === wanted);
    if (match) region = match.value;
    else if (wanted) errors.region = `Please choose your ${inSentence(fields.region.label)} from the list.`;
    else if (fields.region.required) errors.region = `Please choose your ${inSentence(fields.region.label)}.`;
  }

  const postalCode = normalizePostalCode(countryCode, postalValue);
  const pattern = POSTAL[countryCode]?.re;
  const example = fields.postal.example ? ` (for example ${fields.postal.example})` : "";

  if (!postalCode) {
    if (fields.postal.required) errors.postalCode = `${fields.postal.label} is required.`;
  } else if (postalCode.length > 12 || (pattern && !pattern.test(postalCode))) {
    errors.postalCode = `Enter a valid ${inSentence(fields.postal.label)}${example}.`;
  }

  return { errors, region, postalCode };
}
