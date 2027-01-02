// lib/commissionPlacesServer.js
// Reads the monthly numbers for a page. A problem here must never take the
// page down, so it simply shows nothing.
import CommissionBook from '../models/CommissionBook';
import { publicPlaces } from './commissionPlaces';

export async function loadPublicPlaces() {
  try {
    return publicPlaces(await CommissionBook.findById('main').lean());
  } catch (error) {
    console.error('[commission-places] not shown:', error?.message);
    return null;
  }
}
