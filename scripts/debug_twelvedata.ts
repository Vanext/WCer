
import dotenv from 'dotenv';
import path from 'path';

// Load .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const key = process.env.TWELVEDATA_API_KEY;

async function test() {
    if (!key) {
        console.error('No API Key');
        return;
    }
    console.log('Testing Twelve Data API...');

    // Test 1: ASC with outputsize=5
    // Does it return the OLDEST 5 records available? Or the NEWEST 5 sorted ASC?
    const urlAsc = `https://api.twelvedata.com/time_series?symbol=SPY&interval=1day&outputsize=5&apikey=${key}&order=ASC`;
    try {
        const res = await fetch(urlAsc);
        const data = await res.json();
        console.log('\n--- ASC (size=5) ---');
        if (data.values) {
            console.log('First:', data.values[0]);
            console.log('Last:', data.values[data.values.length - 1]);
        } else {
            console.log('Error:', data);
        }
    } catch (e) { console.error(e); }

    // Test 2: DESC with outputsize=5
    // Should return NEWEST 5
    const urlDesc = `https://api.twelvedata.com/time_series?symbol=SPY&interval=1day&outputsize=5&apikey=${key}&order=DESC`;
    try {
        const res = await fetch(urlDesc);
        const data = await res.json();
        console.log('\n--- DESC (size=5) ---');
        if (data.values) {
            console.log('First (Newest?):', data.values[0]);
            console.log('Last (Oldest of batch?):', data.values[data.values.length - 1]);
        } else {
            console.log('Error:', data);
        }
    } catch (e) { console.error(e); }
}

test();
