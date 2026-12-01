/**
 * Inferred generators. Each function chooses a fake value from the name and
 * the kind of a field, for example an email address for a field `email`.
 */

import type { Faker } from "@faker-js/faker";
import type { GenerateContext } from "../fields.js";

type Infer<T> = (context: GenerateContext) => T;

interface Rule<T> {
  /** The normalized names that the rule matches. */
  readonly names: readonly string[];
  readonly make: Infer<T>;
}

/**
 * Split a field name into lowercase words. `avatarUrl`, `avatar_url` and
 * `AvatarURL` all give `["avatar", "url"]`.
 */
export function splitName(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word.length > 0)
    .map((word) => word.toLowerCase());
}

/**
 * Find the rule for a field name. The full name has priority. Then the
 * function tries the last word only, for example `name` in `authorName`.
 */
function findRule<T>(rules: readonly Rule<T>[], name: string): Rule<T> | undefined {
  const words = splitName(name);
  const full = words.join("");
  const last = words.at(-1) ?? "";
  return (
    rules.find((rule) => rule.names.includes(full)) ??
    rules.find((rule) => rule.names.includes(last))
  );
}

function text(record: Readonly<Record<string, unknown>>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function sentence(faker: Faker): string {
  return faker.lorem.sentence({ min: 3, max: 6 }).replace(/\.$/, "");
}

const stringRules: readonly Rule<string>[] = [
  {
    names: ["email", "emailaddress", "mail"],
    make: ({ faker, record }) => {
      const firstName = text(record, "firstName");
      const lastName = text(record, "lastName");
      return faker.internet
        .email({
          ...(firstName === undefined ? {} : { firstName }),
          ...(lastName === undefined ? {} : { lastName }),
        })
        .toLowerCase();
    },
  },
  { names: ["firstname", "givenname"], make: ({ faker }) => faker.person.firstName() },
  { names: ["lastname", "surname", "familyname"], make: ({ faker }) => faker.person.lastName() },
  {
    names: ["name", "fullname", "displayname", "author", "owner"],
    make: ({ faker, record }) => {
      const firstName = text(record, "firstName");
      const lastName = text(record, "lastName");
      return firstName !== undefined && lastName !== undefined
        ? `${firstName} ${lastName}`
        : faker.person.fullName();
    },
  },
  { names: ["username", "login", "handle", "nickname"], make: ({ faker }) => faker.internet.username() },
  {
    names: ["avatar", "avatarurl", "profileimage", "profileimageurl", "profilepicture", "photo", "photourl"],
    make: ({ faker }) => faker.image.avatar(),
  },
  {
    names: ["image", "imageurl", "picture", "thumbnail", "thumbnailurl", "cover", "coverurl"],
    make: ({ faker }) => faker.image.url(),
  },
  { names: ["phone", "phonenumber", "mobile", "tel", "telephone"], make: ({ faker }) => faker.phone.number() },
  { names: ["city", "town"], make: ({ faker }) => faker.location.city() },
  { names: ["country"], make: ({ faker }) => faker.location.country() },
  { names: ["state", "region", "province"], make: ({ faker }) => faker.location.state() },
  {
    names: ["address", "street", "streetaddress", "addressline"],
    make: ({ faker }) => faker.location.streetAddress(),
  },
  { names: ["zip", "zipcode", "postalcode", "postcode"], make: ({ faker }) => faker.location.zipCode() },
  { names: ["company", "companyname", "organization", "organisation"], make: ({ faker }) => faker.company.name() },
  { names: ["jobtitle", "job", "position"], make: ({ faker }) => faker.person.jobTitle() },
  { names: ["title", "headline", "subject", "label"], make: ({ faker }) => sentence(faker) },
  {
    names: ["description", "bio", "about", "body", "content", "text", "summary", "note", "notes", "comment", "message"],
    make: ({ faker }) => faker.lorem.paragraph(),
  },
  { names: ["url", "website", "homepage", "link", "href"], make: ({ faker }) => faker.internet.url() },
  { names: ["domain", "domainname"], make: ({ faker }) => faker.internet.domainName() },
  { names: ["slug"], make: ({ faker }) => faker.lorem.slug() },
  { names: ["color", "colour"], make: ({ faker }) => faker.color.human() },
  { names: ["password"], make: ({ faker }) => faker.internet.password() },
  { names: ["product", "productname"], make: ({ faker }) => faker.commerce.productName() },
  { names: ["currency"], make: ({ faker }) => faker.finance.currencyCode() },
  { names: ["word", "tag", "category", "keyword"], make: ({ faker }) => faker.lorem.word() },
];

const numberRules: readonly Rule<number>[] = [
  {
    names: ["price", "amount", "cost", "total", "subtotal", "balance", "salary", "fee"],
    make: ({ faker }) => faker.number.float({ min: 1, max: 1000, fractionDigits: 2 }),
  },
  { names: ["age"], make: ({ faker }) => faker.number.int({ min: 18, max: 80 }) },
  { names: ["rating", "stars", "score"], make: ({ faker }) => faker.number.float({ min: 1, max: 5, fractionDigits: 1 }) },
  { names: ["percent", "percentage", "progress"], make: ({ faker }) => faker.number.int({ min: 0, max: 100 }) },
  {
    names: ["count", "quantity", "qty", "stock", "views", "likes", "votes"],
    make: ({ faker }) => faker.number.int({ min: 0, max: 500 }),
  },
  { names: ["year"], make: ({ faker }) => faker.number.int({ min: 1990, max: 2025 }) },
  { names: ["lat", "latitude"], make: ({ faker }) => faker.location.latitude() },
  { names: ["lng", "lon", "longitude"], make: ({ faker }) => faker.location.longitude() },
  { names: ["order", "position", "rank", "sort", "index"], make: ({ index }) => index + 1 },
];

const dateRules: readonly Rule<Date>[] = [
  {
    names: ["updatedat", "updated", "modifiedat", "editedat"],
    make: ({ faker, record }) => {
      const created = record["createdAt"];
      return created instanceof Date
        ? faker.date.between({ from: created, to: faker.defaultRefDate() })
        : faker.date.recent({ days: 30 });
    },
  },
  {
    names: ["birthday", "birthdate", "dateofbirth", "dob", "born"],
    make: ({ faker }) => faker.date.birthdate(),
  },
  {
    names: ["dueat", "duedate", "due", "deadline", "expiresat", "expires", "startsat", "endsat", "scheduledat"],
    make: ({ faker }) => faker.date.soon({ days: 60 }),
  },
];

/** Return an inferred generator for a string field. */
export function inferString(name: string): Infer<string> {
  return findRule(stringRules, name)?.make ?? (({ faker }) => faker.lorem.words({ min: 1, max: 3 }));
}

/** Return an inferred generator for a number field. */
export function inferNumber(name: string): Infer<number> {
  return findRule(numberRules, name)?.make ?? (({ faker }) => faker.number.int({ min: 0, max: 1000 }));
}

/** Return an inferred generator for a date field. The default is a date in the last year. */
export function inferDate(name: string): Infer<Date> {
  return findRule(dateRules, name)?.make ?? (({ faker }) => faker.date.past({ years: 1 }));
}
