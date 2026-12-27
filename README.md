# Playwright API Tests – Swagger Petstore

This study and portfolio project covers the [Swagger Petstore v2 API](https://petstore.swagger.io/) using JavaScript, Node.js and Playwright Test. It was developed during *Formação em Teste de Software e QA* at [Iterasys](https://iterasys.com.br/) (Class 147).

The **Pet** suite preserves the instructor-led classroom exercises. The **User** suite applies those techniques in **Assignment 18**, with independent tests, generated identifiers and checks for persisted changes.

## Test coverage

The supplied data produces 14 tests. Both suites use Playwright's `request` fixture to send HTTP requests to `https://petstore.swagger.io/v2/`.

| Suite | CRUD | Login example | Data-driven POST | Total |
| --- | ---: | ---: | ---: | ---: |
| [Pet](tests/api/pet.spec.js) | 4 | 1 | 2 | 7 |
| [User](tests/api/user.spec.js) | 4 | 0 | 3 | 7 |

### Pet – classroom exercises

The serial workflow creates a pet from `data/json/pet.json`, retrieves it by ID, changes its status to `sold` and deletes it. Tests check HTTP status codes, compare complete POST and PUT response bodies with the submitted payloads, and inspect individual GET and DELETE fields.

Before deletion, a login example extracts a session value from the `GET /user/login` response, stores it and sends it as `Bearer <value>` in the custom `apiToken` header. This demonstrates token handling. Whether the server requires or validates that value is outside the scope of the example.

### User – Assignment 18

Each test generates a random numeric ID, a UUID-based username and a matching email address. GET, PUT and DELETE create their own users, so tests can run individually or in parallel.

| Operation | Expected response and functional checks |
| --- | --- |
| `POST /user` | HTTP 200. Check the confirmation and retrieve the user to verify seven stored fields. |
| `GET /user/{username}` | HTTP 200. Check ID, username, first name, last name, email, phone and user status. |
| `PUT /user/{username}` | HTTP 200. Check the confirmation, then retrieve the user to verify changes to both names and phone, plus preservation of ID, username, email and status. |
| `DELETE /user/{username}` | Verify the user's identity before deletion. Expect HTTP 200 and a confirmation, then HTTP 404 with `User not found` on a subsequent GET. |

For POST, PUT and DELETE, the confirmation checks cover `code` (200), `type` (`unknown`) and `message`. The message contains the ID as text for POST and PUT, and the username for DELETE.

Each User test attempts cleanup in `finally` unless a GET has already confirmed deletion. Cleanup accepts HTTP 200 or 404 and reports unexpected failures through soft assertions to preserve earlier errors.

## Data-driven testing (DDT)

Both suites use `csv-parse` and `forEach()` to register one POST test per CSV record.

- [pets.csv](data/csv/pets.csv) supplies Garfield and Snoopy. Each row becomes a nested payload with a category, photo URLs and tags.
- [users.csv](data/csv/users.csv) covers a standard registration, a compound first name and a phone with a leading zero paired with status zero. The tests keep phone numbers as strings and convert `userStatus` to a number.

After each data-driven User POST, a GET checks the persisted values against the source CSV row. This can catch payload construction errors that a comparison with the submitted object alone could miss.

The User file checks for at least three rows, required values and valid nonnegative 32-bit status values during test discovery. Invalid data can block the entire User suite, including filtered runs.

## Project structure

```text
data/
  csv/
    pets.csv
    users.csv
  json/
    pet.json
docs/
  comentarios.txt       # Classroom notes
tests/api/
  pet.spec.js
  user.spec.js
playwright.config.js    # Base URL, execution settings and HTML reporter
package.json            # Project metadata and dependencies
package-lock.json       # Locked dependency versions
.gitignore              # Local dependencies and generated test artifacts
```

## Running the tests

Install Node.js and npm. From the repository root, install the locked dependencies and run the full suite with the Playwright CLI.

```bash
npm ci
npx playwright test
```

Run a specific suite or select only data-driven tests.

```bash
# Pet or User
npx playwright test tests/api/pet.spec.js
npx playwright test tests/api/user.spec.js

# All DDT cases, then DDT by entity
npx playwright test --grep "DDT"
npx playwright test tests/api/pet.spec.js --grep "DDT"
npx playwright test tests/api/user.spec.js --grep "DDT"
```

Playwright generates an HTML report in `playwright-report/`. Open it manually after a run.

```bash
npx playwright show-report
```

## Scope and limitations

Swagger Petstore is a public API commonly used for learning and practicing API testing. This project focuses on demonstrating API test automation techniques rather than providing full API coverage.

Because the tests run against a shared public API, service availability and changes made by other users may affect test results.

The classroom Pet suite preserves its original serial execution and fixed test data, while the User suite uses independent tests, dynamically generated identifiers, and cleanup strategies to improve isolation and reduce data collisions.