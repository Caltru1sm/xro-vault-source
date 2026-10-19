import { Injectable } from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {BehaviorSubject} from 'rxjs';

@Injectable()
export class PriceService {
  // Bumped from `nanovault-price`: existing clients have a bad ~1 USD price cached and
  // it renders on load before the first fetch returns.
  storeKey = `nanovault-price-v2`;
  fxStoreKey = `nanovault-fx-v1`;

  apiUrl = `https://data.nanswap.com/get-markets`;
  // Free, no API key, sends Access-Control-Allow-Origin: *, covers every fiat code in
  // the currency dropdown.
  fxUrl = `https://open.er-api.com/v6/latest/USD`;

  // Look markets up by key, never by array position. Nanswap returns every pair it
  // lists, and a pair inserted ahead of XRO silently shifts a hardcoded index onto
  // someone else's price - index 4 had drifted onto NANUSD/XNO, a stablecoin, so the
  // wallet valued 1 XRO at ~1 USD.
  marketKey = `XRO/XNO`;
  btcMarketKey = `NANBTC/XNO`;

  // Fiat rates are published once a day upstream but getPrice() runs every five minutes.
  fxTtl = 60 * 60 * 1000;

  price = {
    lastPrice: 0,
    lastPriceBTC: 0,
  };
  lastPrice$ = new BehaviorSubject(1);

  fx: { rates: any, fetched: number } = null;

  constructor(private http: HttpClient) {
    this.loadSavedPrice();
    this.loadSavedFx();
  }

  /**
   * bignumber.js v5 THROWS on a number primitive with more than 15 significant digits,
   * and every fiat consumer in the app (reloadFiatBalances, converter, account-details,
   * receive) pipes this value straight into BigNumber. Nanswap returns 17-digit floats,
   * so one unclamped value takes down the entire fiat UI - perpetual spinners plus a
   * misleading "disable your AdBlocker" notice from the catch in updateFiatPrices().
   * 15 digits is still vastly more precision than any displayed figure needs.
   */
  clamp(value: number): number {
    return Number(Number(value).toPrecision(15));
  }

  async getPrice(currency = 'USD') {
    if (!currency) return; // No currency defined, do not refetch

    // Never reject: the caller chains its next refresh after awaiting this, so a thrown
    // network error would silently stop all future price updates for the session.
    const markets: any = await this.http.get(`${this.apiUrl}`).toPromise().catch(() => null);
    if (!Array.isArray(markets)) {
      return this.price.lastPrice;
    }

    const usdPrice = this.marketPriceUsd(markets, this.marketKey);
    if (usdPrice === null) {
      return this.price.lastPrice;
    }

    // Every Nanswap pair is quoted in USD, so XRO priced in BTC is simply the ratio of
    // the two USD figures - no FX lookup needed for the BTC option.
    const btcUsd = this.marketPriceUsd(markets, this.btcMarketKey);
    this.price.lastPriceBTC = btcUsd ? this.clamp(usdPrice / btcUsd) : 0;

    let converted: number;
    if (currency === 'USD') {
      converted = usdPrice;
    } else if (currency === 'BTC') {
      converted = this.price.lastPriceBTC;
    } else {
      const rate = await this.getFxRate(currency);
      // Keep the last known good price rather than showing a USD figure wearing another
      // currency's symbol.
      if (rate === null) {
        return this.price.lastPrice;
      }
      converted = this.clamp(usdPrice * rate);
    }

    // These figures drive send/receive amount entry, not just display, so a bad value is
    // worse than a stale one.
    if (!Number.isFinite(converted) || converted <= 0) {
      return this.price.lastPrice;
    }

    this.price.lastPrice = converted;

    this.savePrice();

    this.lastPrice$.next(converted);

    return this.price.lastPrice;
  }

  marketPriceUsd(markets: any[], key: string): number | null {
    const market = markets.find(m => m && m.key === key);
    const value = market ? Number(market.midPriceUSD) : NaN;

    return Number.isFinite(value) && value > 0 ? this.clamp(value) : null;
  }

  async getFxRate(currency: string): Promise<number | null> {
    const now = Date.now();

    if (!this.fx || (now - this.fx.fetched) > this.fxTtl) {
      const response: any = await this.http.get(`${this.fxUrl}`).toPromise().catch(() => null);
      if (response && response.result === 'success' && response.rates) {
        this.fx = { rates: response.rates, fetched: now };
        this.saveFx();
      }
      // On failure fall through and reuse an expired table if we have one - day-old fiat
      // rates beat no conversion at all.
    }

    if (!this.fx) return null;

    const rate = Number(this.fx.rates[currency]);

    return Number.isFinite(rate) && rate > 0 ? rate : null;
  }

  loadSavedPrice() {
    const priceData = localStorage.getItem(this.storeKey);
    if (!priceData) return false;

    try {
      const saved = JSON.parse(priceData);
      // Clamp on the way back in too: an older build may have persisted a raw float.
      this.price = {
        lastPrice: this.clamp(saved.lastPrice || 0),
        lastPriceBTC: this.clamp(saved.lastPriceBTC || 0),
      };
    } catch (err) {
      this.price = { lastPrice: 0, lastPriceBTC: 0 };
    }
  }

  savePrice() {
    localStorage.setItem(this.storeKey, JSON.stringify(this.price));
  }

  loadSavedFx() {
    const fxData = localStorage.getItem(this.fxStoreKey);
    if (!fxData) return false;

    try {
      this.fx = JSON.parse(fxData);
    } catch (err) {
      this.fx = null;
    }
  }

  saveFx() {
    localStorage.setItem(this.fxStoreKey, JSON.stringify(this.fx));
  }

}
