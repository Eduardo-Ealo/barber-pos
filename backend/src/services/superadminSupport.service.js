const AppError = require('../utils/AppError');
const { ROLES } = require('../utils/roles');
const { addDays } = require('../utils/datetime');
const subscriptionModel = require('../models/subscription.model');
const saleListService = require('./saleList.service');
const cashRegisterService = require('./cashRegister.service');
const appointmentService = require('./appointment.service');
const productService = require('./product.service');
const userService = require('./user.service');
const clientService = require('./client.service');
const { getShopNow } = require('./clock.service');

const assertShopExists = async (shopId) => {
  if (!(await subscriptionModel.findShopId(shopId))) {
    throw AppError.notFound('Barbería no encontrada');
  }
};

const shopAdminActor = (shopId) => ({ barbershopId: shopId, role: ROLES.ADMIN });

const listSales = async (shopId, query) => {
  await assertShopExists(shopId);
  return saleListService.list(shopAdminActor(shopId), query);
};

const listCashRegisters = async (shopId, query) => {
  await assertShopExists(shopId);
  return cashRegisterService.list(shopAdminActor(shopId), query);
};

const listCashMovements = async (shopId, registerId, query) => {
  await assertShopExists(shopId);
  return cashRegisterService.listMovements(shopAdminActor(shopId), { registerId, query });
};

const listAppointments = async (shopId, query) => {
  await assertShopExists(shopId);
  return appointmentService.list(shopAdminActor(shopId), query);
};

const listInventory = async (shopId, query) => {
  await assertShopExists(shopId);
  return productService.list(shopAdminActor(shopId), query);
};

const listTeam = async (shopId, query) => {
  await assertShopExists(shopId);
  return userService.list(shopId, query);
};

const listClients = async (shopId, query) => {
  await assertShopExists(shopId);
  return clientService.list(shopId, query);
};

const overview = async (shopId) => {
  await assertShopExists(shopId);
  const actor = shopAdminActor(shopId);
  const today = (await getShopNow(shopId)).slice(0, 10);
  const [sales, registers, appointments, inventory, team, clients] = await Promise.all([
    saleListService.list(actor, { from: addDays(today, -29), to: today, limit: 1 }),
    cashRegisterService.list(actor, { status: 'open', limit: 1 }),
    appointmentService.list(actor, { date: today, limit: 1 }),
    productService.list(actor, { lowStock: true, limit: 1 }),
    userService.list(shopId, { isActive: true, limit: 1 }),
    clientService.list(shopId, { limit: 1 }),
  ]);

  return {
    date: today,
    sales: sales.meta.summary,
    openCashRegisters: registers.meta.total,
    appointmentsToday: appointments.meta.total,
    lowStockProducts: inventory.meta.total,
    activeTeamMembers: team.meta.total,
    clients: clients.meta.total,
  };
};

module.exports = {
  overview,
  listSales,
  listCashRegisters,
  listCashMovements,
  listAppointments,
  listInventory,
  listTeam,
  listClients,
};
