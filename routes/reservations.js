var express = require('express');
var router = express.Router();
let { checkLogin } = require('../utils/authHandler.js')
let reservationController = require('../controllers/reservations')
const { default: mongoose } = require('mongoose');

// get all reservations of user
router.get('/', checkLogin, async function (req, res, next) {
    try {
        let userId = req.userId;
        let reservations = await reservationController.getReservations(userId);
        res.send(reservations);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

// get one reservation of user
router.get('/:id', checkLogin, async function (req, res, next) {
    try {
        let userId = req.userId;
        let reservation = await reservationController.getReservationById(userId, req.params.id);
        if (!reservation) {
            return res.status(404).send({ message: 'Reservation not found' });
        }
        res.send(reservation);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

// reserve a cart
router.post('/reserveACart', checkLogin, async function (req, res, next) {
    let session = await mongoose.startSession();
    session.startTransaction();
    try {
        let userId = req.userId;
        let reservation = await reservationController.reserveACart(userId, session);
        await session.commitTransaction();
        res.send(reservation);
    } catch (error) {
        await session.abortTransaction();
        res.status(400).send({ message: error.message });
    } finally {
        session.endSession();
    }
});

// reserve items
router.post('/reserveItems', checkLogin, async function (req, res, next) {
    let session = await mongoose.startSession();
    session.startTransaction();
    try {
        let userId = req.userId;
        let { items } = req.body; // items: [{ productId, quantity }]
        let reservation = await reservationController.reserveItems(userId, items, session);
        await session.commitTransaction();
        res.send(reservation);
    } catch (error) {
        await session.abortTransaction();
        res.status(400).send({ message: error.message });
    } finally {
        session.endSession();
    }
});

// cancel reserve
router.post('/cancelReserve/:id', checkLogin, async function (req, res, next) {
    try {
        let userId = req.userId;
        let reservation = await reservationController.cancelReserve(userId, req.params.id);
        res.send(reservation);
    } catch (error) {
        res.status(400).send({ message: error.message });
    }
});

module.exports = router;