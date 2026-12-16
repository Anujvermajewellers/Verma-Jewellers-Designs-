import { readFile } from 'node:fs/promises';
import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initializeTestEnvironment, assertSucceeds, assertFails
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const projectId = 'demo-verma-jewellers';
const ownerUid = 'aP7mOPc2CWPFdGOms1jwVtdAmzC3';
let env;
let owner, customer, other, guest;

before(async () => {
  const rules = await readFile('firestore.rules.artificial-store-merged-draft', 'utf8');
  env = await initializeTestEnvironment({ projectId, firestore: { rules } });
  owner = env.authenticatedContext(ownerUid, { email: 'owner@example.com' }).firestore();
  customer = env.authenticatedContext('customer-1', { email: 'customer@example.com' }).firestore();
  other = env.authenticatedContext('customer-2', { email: 'other@example.com' }).firestore();
  guest = env.unauthenticatedContext().firestore();
});

after(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'artificialSettings/store'), {
      storeEnabled: true, checkoutEnabled: true, codEnabled: true,
      allIndiaDeliveryEnabled: true
    });
    await setDoc(doc(db, 'artificialProducts/active-1'), {
      name: 'Test earrings', active: true, price: 100, stock: 5
    });
    await setDoc(doc(db, 'artificialProducts/inactive-1'), {
      name: 'Hidden item', active: false
    });
    await setDoc(doc(db, 'artificialOrders/order-customer-1'), {
      customerUid: 'customer-1', orderStatus: 'Confirmed', paymentStatus: 'Unpaid'
    });
    await setDoc(doc(db, 'artificialOrders/order-customer-2'), {
      customerUid: 'customer-2', orderStatus: 'Confirmed'
    });
  });
});

function validRequest(overrides = {}) {
  return {
    customerUid: 'customer-1',
    customerName: 'Test Customer',
    phone: '9876543210',
    customerEmail: 'customer@example.com',
    shippingAddress: {
      addressLine: '10 Main Road', city: 'Ludhiana',
      state: 'Punjab', postalCode: '141001'
    },
    items: [{ productId: 'active-1', quantity: 1, name: 'Test earrings', pricePaise: 10000 }],
    requestStatus: 'Pending Review',
    paymentMethod: 'COD',
    createdAt: new Date(),
    ...overrides
  };
}

test('public visitor can read active product, not inactive product', async () => {
  await assertSucceeds(getDoc(doc(guest, 'artificialProducts/active-1')));
  await assertFails(getDoc(doc(guest, 'artificialProducts/inactive-1')));
});

test('store-off switch blocks public product reads', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), 'artificialSettings/store'), { storeEnabled: false });
  });
  await assertFails(getDoc(doc(guest, 'artificialProducts/active-1')));
});

test('only owner can create, edit and delete artificial products', async () => {
  await assertFails(setDoc(doc(customer, 'artificialProducts/new'), { active: true }));
  await assertFails(updateDoc(doc(customer, 'artificialProducts/active-1'), { stock: 4 }));
  await assertFails(deleteDoc(doc(customer, 'artificialProducts/active-1')));
  await assertSucceeds(setDoc(doc(owner, 'artificialProducts/new'), { active: true }));
  await assertSucceeds(updateDoc(doc(owner, 'artificialProducts/active-1'), { stock: 4 }));
  await assertSucceeds(deleteDoc(doc(owner, 'artificialProducts/new')));
});

test('customer can create and edit own allowed profile only when registration is enabled', async () => {
  await assertFails(setDoc(doc(customer, 'artificialCustomers/customer-1'), {
    displayName: 'Customer', phone: '9876543210', createdAt: new Date()
  }));
  await env.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), 'artificialSettings/store'), { customerRegistrationEnabled: true });
  });
  await assertSucceeds(setDoc(doc(customer, 'artificialCustomers/customer-1'), {
    displayName: 'Customer', phone: '9876543210', createdAt: new Date()
  }));
  await assertFails(setDoc(doc(customer, 'artificialCustomers/customer-2'), {
    displayName: 'Other', phone: '9876543211', createdAt: new Date()
  }));
  await assertSucceeds(updateDoc(doc(customer, 'artificialCustomers/customer-1'), {
    displayName: 'Updated', updatedAt: new Date()
  }));
  await assertFails(updateDoc(doc(customer, 'artificialCustomers/customer-1'), { role: 'owner' }));
  await assertFails(deleteDoc(doc(customer, 'artificialCustomers/customer-1')));
  await assertFails(getDoc(doc(other, 'artificialCustomers/customer-1')));
  await assertSucceeds(getDoc(doc(owner, 'artificialCustomers/customer-1')));
});

test('customer can submit a valid COD request only for their own authenticated email', async () => {
  await assertSucceeds(setDoc(doc(customer, 'artificialOrderRequests/request-1'), validRequest()));
  await assertFails(setDoc(doc(customer, 'artificialOrderRequests/request-forged'), validRequest({
    customerEmail: 'other@example.com'
  })));
  await assertFails(setDoc(doc(customer, 'artificialOrderRequests/request-uid'), validRequest({
    customerUid: 'customer-2'
  })));
  await assertFails(setDoc(doc(guest, 'artificialOrderRequests/guest'), validRequest()));
});

test('order request is rejected for invalid PIN, empty cart, or extra fields', async () => {
  await assertFails(setDoc(doc(customer, 'artificialOrderRequests/bad-pin'), validRequest({
    shippingAddress: { addressLine: '10 Main Road', city: 'Ludhiana', state: 'Punjab', postalCode: '1234' }
  })));
  await assertFails(setDoc(doc(customer, 'artificialOrderRequests/empty'), validRequest({ items: [] })));
  await assertFails(setDoc(doc(customer, 'artificialOrderRequests/extra'), validRequest({ isPaid: true })));
});

test('checkout request blocked when checkout, COD, or all-India delivery is disabled', async () => {
  for (const setting of ['checkoutEnabled', 'codEnabled', 'allIndiaDeliveryEnabled']) {
    await env.withSecurityRulesDisabled(async context => {
      await updateDoc(doc(context.firestore(), 'artificialSettings/store'), { [setting]: false });
    });
    await assertFails(setDoc(doc(customer, 'artificialOrderRequests/blocked-' + setting), validRequest()));
    await env.withSecurityRulesDisabled(async context => {
      await updateDoc(doc(context.firestore(), 'artificialSettings/store'), { [setting]: true });
    });
  }
});

test('customers can read only their own confirmed orders and cannot write them', async () => {
  await assertSucceeds(getDoc(doc(customer, 'artificialOrders/order-customer-1')));
  await assertFails(getDoc(doc(customer, 'artificialOrders/order-customer-2')));
  await assertFails(setDoc(doc(customer, 'artificialOrders/forged'), {
    customerUid: 'customer-1', paymentStatus: 'Paid'
  }));
  await assertFails(updateDoc(doc(customer, 'artificialOrders/order-customer-1'), {
    paymentStatus: 'Paid', trackingId: 'FAKE123'
  }));
  await assertSucceeds(getDoc(doc(owner, 'artificialOrders/order-customer-2')));
});

test('only owner can change store settings', async () => {
  await assertSucceeds(getDoc(doc(guest, 'artificialSettings/store')));
  await assertFails(updateDoc(doc(customer, 'artificialSettings/store'), { codEnabled: false }));
  await assertSucceeds(updateDoc(doc(owner, 'artificialSettings/store'), { codEnabled: false }));
});

test('existing Gold collection rules remain owner-write only and public-readable', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'products/gold-1'), { name: 'Gold design' });
  });
  await assertSucceeds(getDoc(doc(guest, 'products/gold-1')));
  await assertFails(updateDoc(doc(customer, 'products/gold-1'), { name: 'Changed' }));
  await assertSucceeds(updateDoc(doc(owner, 'products/gold-1'), { name: 'Owner changed' }));
});


test('customers cannot change or delete submitted requests', async () => {
  await assertSucceeds(setDoc(doc(customer, 'artificialOrderRequests/request-lock'), validRequest()));
  await assertFails(updateDoc(doc(customer, 'artificialOrderRequests/request-lock'), { requestStatus: 'Confirmed' }));
  await assertFails(deleteDoc(doc(customer, 'artificialOrderRequests/request-lock')));
  await assertFails(getDoc(doc(other, 'artificialOrderRequests/request-lock')));
});

test('request item validation rejects malformed items and excessive quantities', async () => {
  await assertFails(setDoc(doc(customer, 'artificialOrderRequests/bad-item'), validRequest({
    items: [{ productId: 'active-1', quantity: 1, isPaid: true }]
  })));
  await assertFails(setDoc(doc(customer, 'artificialOrderRequests/bad-quantity'), validRequest({
    items: [{ productId: 'active-1', quantity: 21 }]
  })));
  await assertFails(setDoc(doc(customer, 'artificialOrderRequests/not-a-map'), validRequest({
    items: ['active-1']
  })));
});
