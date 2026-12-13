/* eslint-disable node/no-unsupported-features/es-syntax */
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const factory = require('./handlerFactory');
const Tour = require('../models/tourModel');
const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');
const Booking = require('./../models/bookingModel');

exports.getCheckoutSession = catchAsync(async (req, res, next) => {
  // 1) Get the currently booked tour
  const tour = await Tour.findById(req.params.tourId);

  // 2) Create checkout session

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'payment', // Specify the mode here
    // Stripe fills in the session id, which confirmCheckout then looks up
    success_url: `${req.protocol}://${req.get(
      'host'
    )}/my-tours?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${req.protocol}://${req.get('host')}/tour/${tour.slug}`,
    customer_email: req.user.email,
    client_reference_id: req.params.tourId,
    metadata: { tour: req.params.tourId, user: req.user.id },
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: `${tour.name} Tour`,
            description: tour.summary,
            images: [
              'https://images.pexels.com/photos/1095601/pexels-photo-1095601.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1'
            ]
          },
          unit_amount: tour.price * 100 // Use 'unit_amount' for price
        },
        quantity: 1
      }
    ]
  });

  // 3) Craete session as response

  res.status(200).json({
    status: 'success',
    session
  });
});

// The only place where a checkout becomes a booking. Stripe's answer decides, so
// nothing from the visitor's link is trusted. Both the customer's return and the
// webhook end up here, and the session id keeps one payment from counting twice.
const saveBooking = async session => {
  const { tour, user } = session.metadata || {};
  if (session.payment_status !== 'paid' || !tour || !user) return;

  try {
    await Booking.updateOne(
      { stripeSession: session.id },
      {
        $setOnInsert: {
          tour,
          user,
          price: session.amount_total / 100,
          paid: true
        }
      },
      { upsert: true }
    );
  } catch (err) {
    // Both arrived at the same moment and the other one was saved first
    if (err.code !== 11000) throw err;
  }
};

// The customer comes back from Stripe: /my-tours?session_id=cs_...
exports.confirmCheckout = catchAsync(async (req, res, next) => {
  const sessionId = req.query.session_id;
  if (!sessionId) return next();

  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(String(sessionId));
  } catch (err) {
    // Stripe doesn't know this session, so there is nothing to book
    if (err.type === 'StripeInvalidRequestError')
      return res.redirect('/my-tours');

    console.log('Could not check a payment:', err.message);
    return next(
      new AppError(
        "We couldn't check your payment with Stripe just now. Please reload this page in a moment.",
        502
      )
    );
  }

  await saveBooking(session);
  res.redirect('/my-tours');
});

// Stripe reports a finished checkout, even if the customer never comes back
exports.webhookCheckout = catchAsync(async (req, res, next) => {
  // With an empty secret anyone could sign a message, so refuse them all
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.log('Webhook refused: STRIPE_WEBHOOK_SECRET is not set');
    return res.status(503).send('Webhook error: not set up');
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers['stripe-signature'],
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.log('Webhook refused:', err.message);
    return res.status(400).send('Webhook error: the signature is not valid');
  }

  if (event.type === 'checkout.session.completed')
    await saveBooking(event.data.object);

  res.status(200).json({ received: true });
});

exports.getAllBookings = factory.getAll(Booking);
exports.createBooking = factory.createOne(Booking);

exports.deleteBooking = factory.deleteOne(Booking);
exports.updateBooking = factory.updateOne(Booking);

exports.getBooking = factory.getOne(Booking);
