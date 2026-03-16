let reservationModel = require('../schemas/reservations')
let cartModel = require('../schemas/cart')
let inventoryModel = require('../schemas/inventories')
let productModel = require('../schemas/products')
let mongoose = require('mongoose')

module.exports = {
    getReservations: async function (userId) {
        return await reservationModel.find({ user: userId }).populate('items.product')
    },
    getReservationById: async function (userId, reservationId) {
        return await reservationModel.findOne({ _id: reservationId, user: userId }).populate('items.product')
    },
    reserveACart: async function (userId, session) {
        // Get user's cart
        let cart = await cartModel.findOne({ user: userId }).populate('items.product')
        if (!cart || cart.items.length === 0) {
            throw new Error('Cart is empty')
        }

        // Check inventory and calculate totals
        let items = []
        let totalAmount = 0
        for (let item of cart.items) {
            let inventory = await inventoryModel.findOne({ product: item.product._id })
            if (!inventory || inventory.stock - inventory.reserved < item.quantity) {
                throw new Error(`Insufficient stock for product ${item.product.title}`)
            }
            let subtotal = item.product.price * item.quantity
            items.push({
                product: item.product._id,
                quantity: item.quantity,
                price: item.product.price,
                subtotal: subtotal
            })
            totalAmount += subtotal
            // Update reserved
            inventory.reserved += item.quantity
            await inventory.save({ session })
        }

        // Create reservation
        let reservation = new reservationModel({
            user: userId,
            items: items,
            totalAmount: totalAmount,
            ExpiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
        })
        await reservation.save({ session })

        // Clear cart
        cart.items = []
        await cart.save({ session })

        return reservation
    },
    reserveItems: async function (userId, items, session) {
        // items: [{ productId, quantity }]
        let reservationItems = []
        let totalAmount = 0
        for (let item of items) {
            let product = await productModel.findById(item.productId)
            if (!product) {
                throw new Error(`Product ${item.productId} not found`)
            }
            let inventory = await inventoryModel.findOne({ product: item.productId })
            if (!inventory || inventory.stock - inventory.reserved < item.quantity) {
                throw new Error(`Insufficient stock for product ${product.title}`)
            }
            let subtotal = product.price * item.quantity
            reservationItems.push({
                product: item.productId,
                quantity: item.quantity,
                price: product.price,
                subtotal: subtotal
            })
            totalAmount += subtotal
            // Update reserved
            inventory.reserved += item.quantity
            await inventory.save({ session })
        }

        // Create reservation
        let reservation = new reservationModel({
            user: userId,
            items: reservationItems,
            totalAmount: totalAmount,
            ExpiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
        })
        await reservation.save({ session })

        return reservation
    },
    cancelReserve: async function (userId, reservationId) {
        let reservation = await reservationModel.findOne({ _id: reservationId, user: userId })
        if (!reservation) {
            throw new Error('Reservation not found')
        }
        if (reservation.status !== 'actived') {
            throw new Error('Reservation cannot be cancelled')
        }

        // Update status
        reservation.status = 'cancelled'
        await reservation.save()

        // Release reserved stock
        for (let item of reservation.items) {
            let inventory = await inventoryModel.findOne({ product: item.product })
            if (inventory) {
                inventory.reserved -= item.quantity
                await inventory.save()
            }
        }

        return reservation
    }
}