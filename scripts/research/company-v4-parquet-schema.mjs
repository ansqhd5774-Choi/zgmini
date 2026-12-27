import {parquetMetadata} from 'hyparquet';
import {paidDates,readPaidDaily} from '../pc-writer/marketparquet-paid-store.mjs';
export function inspectStockSchema(base){
 const dates=paidDates(base,'stock_daily');
 if(!dates.length)throw Error('V4_STOCK_ARCHIVE_EMPTY');
 const date=dates.at(-1),{bytes,receipt}=readPaidDaily(base,'stock_daily',date);
 const metadata=parquetMetadata(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 return {date,priceMode:receipt.priceMode,fields:metadata.schema.map(s=>({name:s.name,type:s.type??null,children:s.num_children??0})),rowsExposed:0,providerCalls:0};
}
