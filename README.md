# Setout

Guided outdoor tours, each drawn as a route. Visitors find a tour that fits their calendar, follow it stop by stop, and book it.

![The home page: a person on a jeep under the northern lights, and the words "Go out with someone who knows the way"](docs/screenshots/home.jpg)

Built with **Node.js**, **Express**, **MongoDB** with Mongoose, **Pug**, **Stripe**, plain CSS and JavaScript. The pages are made on the server, and the same data is available through a REST API.

## What it does

**For visitors**

- Filter the tours by difficulty and by the month they leave. Choices that lead nowhere are switched off, so the list is never empty.
- See the shape of every tour, drawn from the real coordinates of its stops
- Open a tour for its photos, route, guides, departure dates and reviews

**For members**

- Book a tour and pay by card through Stripe
- See booked tours in one place
- Change name, email, photo and password

**For the team, through the API**

- Add, change and delete tours, with photos that are resized on upload
- Manage bookings, reviews and users. What someone may do depends on their role: user, guide, lead guide or admin.

| All tours | One tour |
| --- | --- |
| ![Two tours with their facts, route and price, below filters for difficulty and month](docs/screenshots/tours.jpg) | ![The Park Camper with a photo and a map of its four stops](docs/screenshots/tour.jpg) |

![The home page, a tour in the list and a tour page on a phone](docs/screenshots/phone.jpg)

## Try it

You need Node 18.17 or newer and a MongoDB database, either on your computer or at [MongoDB Atlas](https://www.mongodb.com/atlas).

```bash
git clone https://github.com/borchekojikj/Setout.git
cd Setout
npm ci --omit=dev
```

Create a file named `config.env` in the project folder. Git ignores it, so your keys stay with you.

```ini
NODE_ENV=development
PORT=3030

DATABASE=mongodb://127.0.0.1:27017/setout
DATABASE_PASSWORD=

JWT_SECRET=a-long-random-text-of-your-own
JWT_EXPIRES_IN=90d
JWT_COOKIE_EXPIRES_IN=90

STRIPE_SECRET_KEY=sk_test_your_key
STRIPE_WEBHOOK_SECRET=

EMAIL_HOST=
EMAIL_PORT=
EMAIL_USERNAME=
EMAIL_PASSWORD=
EMAIL_FORM=hello@example.com
```

If your database address contains `<PASSWORD>`, it is replaced with `DATABASE_PASSWORD`. Use a test key from Stripe. Any mail catcher, such as Mailtrap, works for the email settings.

Fill the empty database with nine tours, their guides and reviews, then start the app:

```bash
node dev-data/data/import-dev-data.js --import
npm start
```

Open http://localhost:3030.

**To log in**, create an account. There is no page for this yet, so ask the API:

```bash
curl http://localhost:3030/api/v1/users/signup -H "Content-Type: application/json" -d '{"name":"Jana Trail","email":"jana@demo.example","password":"long-enough-1","passwordConfirm":"long-enough-1"}'
```

Without working email settings the answer is an error, because the welcome email could not be sent. The account exists anyway, and you can log in.

**To try a booking**, pay with Stripe's test card `4242 4242 4242 4242`, any future date and any three digits. It is booked as soon as you return to the site.

Stripe can also report payments on its own, for customers who close the page before they return. On your computer, the [Stripe CLI](https://docs.stripe.com/stripe-cli) passes these messages on. It prints a secret that belongs in `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --events checkout.session.completed --forward-to localhost:3030/webhook-checkout
```

On a server, add `https://your-address/webhook-checkout` as a webhook in Stripe for the event `checkout.session.completed`. While the secret is empty, the app refuses all of these messages.

## The API

Everything starts with `/api/v1`. Logging in returns a token. Send it as `Authorization: Bearer YOUR_TOKEN`.

| Request | What it gives | Who |
| --- | --- | --- |
| `POST /users/signup`, `POST /users/login` | A token | Everyone |
| `GET /tours`, `GET /tours/:id` | Tours. A single tour comes with its reviews | Everyone |
| `GET /tours/top-5-cheap` | The five best rated tours, cheapest first when tied | Everyone |
| `GET /tours/tour-stats` | Ratings and prices for each difficulty | Everyone |
| `GET /tours/tours-within/400/center/34.11,-118.11/unit/mi` | Tours that start within a distance of a place | Everyone |
| `GET /tours/distances/34.11,-118.11/unit/mi` | How far away every tour starts | Everyone |
| `POST /tours`, `PATCH` and `DELETE /tours/:id` | Changes to tours | Lead guides, admins |
| `GET /tours/:id/reviews`, `POST /tours/:id/reviews` | Reviews of a tour. Only users can write one | Members |
| `GET /bookings/checkout-session/:tourId` | A Stripe payment page | Members |
| `/bookings` | All bookings | Lead guides, admins |
| `/users` | All users | Admins |

Lists can be filtered, sorted, shortened and split into pages:

```bash
curl -g "http://localhost:3030/api/v1/tours?difficulty=easy&price[lt]=1000&sort=price&fields=name,price&limit=3"
```

## Good places to look in the code

- [`controllers/bookingController.js`](controllers/bookingController.js): a booking is saved only after Stripe confirms the payment. The customer's return and Stripe's own message lead to the same function, and one payment never counts twice.
- [`utils/tourView.js`](utils/tourView.js): turns coordinates into the route drawings. It corrects for the curve of the earth and moves stops apart when they would overlap.
- [`public/js/setout.js`](public/js/setout.js): the filters, photos and stops, without a framework or a build step. Without JavaScript, every tour is simply listed.
- [`controllers/handlerFactory.js`](controllers/handlerFactory.js): one set of functions to read, create, change and delete, shared by tours, users, reviews and bookings.
- [`utils/apiFeatures.js`](utils/apiFeatures.js): filtering, sorting and pages for every list in the API.
- [`models/reviewModel.js`](models/reviewModel.js): a tour's rating is calculated again whenever a review is added, changed or deleted. One review per person and tour.

The login, account and payment code in `public/js` is bundled with Parcel into `bundle.js`, which is included. You only need to build it again after changing those files.

## The design

The logo is three trail blazes, the painted marks that show hikers the way. In this arrangement they mean that a trail starts here. The same marks show how difficult a tour is, from one to three.

Headings are set in National Park, a typeface modelled on the carved wooden signs in American parks. Text is set in Public Sans.

## What is missing

This is a portfolio project, not a live service.

- Refunds in Stripe do not remove a booking.
- The "Sign up" button and the links in the footer do nothing yet, and there is no page to reset a password.
- Customers see the departure dates but cannot choose one.
- The imported users cannot log in, because the import hashes their passwords a second time.
- `GET /tours/monthly-plan/:year` answers with an error.
- Descriptions and reviews are placeholder text, and the example dates are in the past.
- There are no automated tests.

## Credits

Setout began as Natours, the project from the [Node.js course by Jonas Schmedtmann](https://github.com/jonasschmedtmann/complete-node-bootcamp). The first version of the app, the photos and the example data come from there.

Typefaces: [National Park](https://fonts.google.com/specimen/National+Park) and [Public Sans](https://github.com/uswds/public-sans), SIL Open Font License, loaded from Google Fonts

Made by Borche Kojikj. [LinkedIn](https://www.linkedin.com/in/borce-kojikj-349225208/)
