'use client';
import React, { useEffect, useState } from 'react';
import { Download, Home } from 'lucide-react';

function makeQr(text: string, size = 1200): string {
  const data = new TextEncoder().encode(text);
  const bits: number[] = [];
  const append = (value: number, count: number) => { for (let i=count-1;i>=0;i--) bits.push((value>>>i)&1); };
  append(0b0100,4); append(data.length,8); for (const byte of data) append(byte,8);
  const capacity = 80; append(0,Math.min(4,80*8-bits.length)); while(bits.length%8) bits.push(0);
  const codewords=[] as number[]; for(let i=0;i<bits.length;i+=8){let v=0;for(let j=0;j<8;j++)v=(v<<1)|bits[i+j];codewords.push(v)}
  let toggle=0; while(codewords.length<capacity) codewords.push((toggle++%2)?0x11:0xec);
  const exp=new Uint8Array(512),log=new Uint8Array(256);let x=1;for(let i=0;i<255;i++){exp[i]=x;log[x]=i;x<<=1;if(x&0x100)x^=0x11d}for(let i=255;i<512;i++)exp[i]=exp[i-255];
  const mul=(a:number,b:number)=>a&&b?exp[log[a]+log[b]]:0;
  let gen=[1];for(let i=0;i<20;i++){const next=Array(gen.length+1).fill(0);gen.forEach((v,j)=>{next[j]^=v;next[j+1]^=mul(v,exp[i])});gen=next}
  const ecc=Array(20).fill(0);for(const c of codewords){const factor=c^ecc.shift()!;ecc.push(0);for(let j=0;j<20;j++)ecc[j]^=mul(gen[j+1],factor)}
  const all=[...codewords,...ecc],version=4,n=33,matrix=Array.from({length:n},()=>Array(n).fill(null)),reserved=Array.from({length:n},()=>Array(n).fill(false));
  const put=(r:number,c:number,v:number)=>{if(r>=0&&r<n&&c>=0&&c<n){matrix[r][c]=v;reserved[r][c]=true}};
  const finder=(r0:number,c0:number)=>{for(let r=-1;r<=7;r++)for(let c=-1;c<=7;c++){const on=r>=0&&r<=6&&c>=0&&c<=6&&(r===0||r===6||c===0||c===6||(r>=2&&r<=4&&c>=2&&c<=4));put(r0+r,c0+c,on?1:0)}};
  finder(0,0);finder(0,n-7);finder(n-7,0);
  for(let i=8;i<n-8;i++){put(6,i,i%2?0:1);put(i,6,i%2?0:1)}
  for(let r=0;r<5;r++)for(let c=0;c<5;c++)put(n-11+r,n-11+c,(r===0||r===4||c===0||c===4||r===2&&c===2)?1:0);
  const format=(mask:number)=>{const e=((mask<<10));let rem=e;for(let i=14;i>=10;i--)if((rem>>>i)&1)rem^=0x537<<(i-10);return (((mask<<10)|rem)^0x5412)};
  const fmt=format(0);for(let i=0;i<15;i++){const b=(fmt>>>i)&1;if(i<6)put(i,8,b);else if(i<8)put(i+1,8,b);else put(n-15+i,8,b);if(i<8)put(8,n-i-1,b);else if(i<9)put(8,15-i,b);else put(8,14-i,b)}put(n-8,8,1);
  let bit=0,up=true;for(let right=n-1;right>0;right-=2){if(right===6)right--;for(let vert=0;vert<n;vert++){const row=up?n-1-vert:vert;for(let j=0;j<2;j++){const col=right-j;if(!reserved[row][col]){const raw=bit<all.length*8?((all[bit>>>3]>>>(7-(bit&7)))&1):0;matrix[row][col]=raw^(((row+col)%2)===0?1:0);bit++}}}up=!up}
  const margin=4,scale=size/(n+margin*2),canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.fillStyle='#102A43';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(matrix[r][c])ctx.fillRect(Math.floor((c+margin)*scale),Math.floor((r+margin)*scale),Math.ceil(scale),Math.ceil(scale));return canvas.toDataURL('image/png');
}
export function WelcomeQrPage(){const [origin,setOrigin]=useState('');useEffect(()=>setOrigin(window.location.origin),[]);const value=origin?makeQr(`${origin}/welcome`):'';return <main className="grid min-h-screen place-items-center bg-[#FBF9F4] px-5 py-10 text-[#102A43]"><section className="w-full max-w-lg rounded-3xl border border-[#eadfca] bg-white p-7 text-center shadow-xl sm:p-10"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#102A43] text-[#D4A853]"><Home/></span><h1 className="mt-5 text-2xl font-bold">Meraki Homes welcome QR</h1><p className="mt-2 break-all text-sm text-slate-500">{origin}/welcome</p>{value&&<img src={value} alt="High resolution QR code opening the Meraki Homes welcome page" className="mx-auto mt-5 w-full max-w-[360px] border border-slate-100 p-2"/>}<a href={value||'#'} download="meraki-homes-welcome-qr.png" className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#102A43] px-5 text-sm font-bold text-white"><Download size={17}/> Download print QR</a><p className="mt-4 text-xs text-slate-500">Print at 1200 × 1200 px or larger. Confirm the QR using a phone camera before printing.</p></section></main>}
