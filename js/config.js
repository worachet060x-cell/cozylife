/* Little Bloom Valley — config & data tables (Phase 1-2)
   ทุกระบบใน Phase ถัดไปจะอ่านข้อมูลจากไฟล์นี้ */
window.LBV = window.LBV || {};
(function (L) {
  'use strict';

  L.C = {
    TILE: 16,
    W: 44,
    H: 32,
    SPEED: 62,          // px/วินาที (ในหน่วยโลกเกม)
    ENERGY_MAX: 100,
    WATER_MAX: 20,
    REACH: 2.6,         // ระยะที่คลิก/แตะใช้เครื่องมือได้ (หน่วย tile)
    ACT_CD: 0.3,        // คูลดาวน์การใช้เครื่องมือ (วินาที)
    START_MONEY: 500,
    ENERGY_DRAIN: false, // false = การใช้เครื่องมือไม่หักพลังงาน (เปิดกลับได้)
    INV_SLOTS: 30,       // จำนวนช่องกระเป๋าเริ่มต้น (อัปเกรดได้)
    WATER_LEVELS: [20, 40, 60],   // ความจุบัวรดน้ำตามระดับ
    BAG_BONUS: [0, 10, 20],       // ช่องกระเป๋าเพิ่มตามระดับ
    STACK: 99,           // ของซ้อนได้ต่อช่อง
    SAVE_VERSION: 1,
    PASTURE: { x0: 11, x1: 32, y0: 27, y1: 29 }  // ทุ่งสัตว์ (tile ด้านใน)
  };

  // พาเลตต์พาสเทล (ใช้ร่วมกันทั้งเกมและ UI)
  L.PAL = {
    grass1: '#a9db84', grass2: '#97cf72', grass3: '#bde89a', grassD: '#7fb85f',
    dirt: '#e6cc9c', dirtD: '#d3b484', dirtL: '#f0dcb4',
    soilDry: '#b98a5e', soilDryD: '#a0734a', soilDryL: '#cb9e72',
    soilWet: '#80583a', soilWetD: '#684530', soilWetL: '#936846',
    water: '#86cfe8', waterD: '#6fbad8', waterL: '#c4f0fa',
    sand: '#f2e4b4', sandD: '#dccb94',
    wood: '#c99a67', woodD: '#a97a4b', woodL: '#e0b684',
    cream: '#fff3dc', creamD: '#efdcb8',
    pink: '#f4a6b7', pinkD: '#e28a9e', pinkL: '#ffc9d5',
    yellow: '#ffe08a', yellowD: '#f0c25a',
    brown: '#7a5236', outline: '#5b3f2c',
    leaf: '#6fbf6a', leafD: '#52a259', leafL: '#8fdb82',
    stone: '#c9c3b8', stoneD: '#a9a296', stoneL: '#e4dfd4',
    roof: '#e89aa9', roofD: '#d57f92', roofL: '#f4b6c2'
  };

  // เครื่องมือ (ช่อง 1-5) + ช่องเมล็ดพันธุ์ (ช่อง 6)
  L.TOOLS = [
    { id: 'hoe',    name: 'จอบ',             cost: 2,   desc: 'พรวนดินให้พร้อมปลูก' },
    { id: 'can',    name: 'บัวรดน้ำ',        cost: 1,   desc: 'รดน้ำพืช / เติมน้ำที่บ่อ' },
    { id: 'shovel', name: 'พลั่ว',           cost: 2,   desc: 'ขุดพืชหรือคืนดินเป็นหญ้า' },
    { id: 'scythe', name: 'เคียว',           cost: 1.5, desc: 'ตัดหญ้ารก' },
    { id: 'basket', name: 'ตะกร้าเก็บเกี่ยว', cost: 1,   desc: 'เก็บเกี่ยวผลผลิตที่โตเต็มที่' },
    { id: 'seeds',  name: 'เมล็ดพันธุ์',      cost: 1,   desc: 'ปลูกลงดินที่พรวนแล้ว' }
  ];

  L.SEASONS = [
    { id: 'spring', name: 'ฤดูใบไม้ผลิ' },
    { id: 'summer', name: 'ฤดูร้อน' },
    { id: 'autumn', name: 'ฤดูใบไม้ร่วง' },
    { id: 'winter', name: 'ฤดูหนาว' }
  ];
  // Phase 9 จะเปิดใช้: ตอนนี้ปลูกได้ทุกฤดู (ข้อมูลฤดูกาลเตรียมไว้แล้ว)
  L.SEASON_ENFORCED = false;

  L.RARITY = [
    { id: 'common',    name: 'Common',    color: '#9aa5b1' },
    { id: 'uncommon',  name: 'Uncommon',  color: '#6fbf6a' },
    { id: 'rare',      name: 'Rare',      color: '#6fb1e8' },
    { id: 'epic',      name: 'Epic',      color: '#b58be8' },
    { id: 'legendary', name: 'Legendary', color: '#f0b429' }
  ];

  L.QUALITY = [
    { id: 0, name: 'ปกติ', mult: 1 },
    { id: 1, name: 'เงิน', mult: 1.25 },
    { id: 2, name: 'ทอง',  mult: 1.5 }
  ];

  /* พืช 12 ชนิด
     days   = จำนวนวัน (ที่ได้รดน้ำ) จนโตเต็มที่
     regrow = ถ้ามี จะออกผลซ้ำทุก N วันหลังเก็บเกี่ยว
     sell / seed = ราคาขาย / ราคาซื้อเมล็ด (ใช้ใน Phase 4)
     shape = รูปทรงต้นพืชตอนวาด, c = สี */
  L.CROPS = [
    { id: 'carrot',     name: 'แครอท',          en: 'Carrot',       days: 3, regrow: 0, sell: 35,  seed: 15,  seasons: ['spring'],           rarity: 0, shape: 'root',   icon: 'carrot',
      c: { leaf: '#6fbf6a', leafD: '#52a259', fruit: '#f4a259', fruitD: '#e08a3c' } },
    { id: 'radish',     name: 'หัวไชเท้า',       en: 'Radish',       days: 3, regrow: 0, sell: 40,  seed: 18,  seasons: ['spring', 'autumn'], rarity: 0, shape: 'root',   icon: 'radish',
      c: { leaf: '#7fcf7a', leafD: '#5aa95e', fruit: '#f27a96', fruitD: '#d9607e' } },
    { id: 'potato',     name: 'มันฝรั่ง',        en: 'Potato',       days: 4, regrow: 0, sell: 60,  seed: 25,  seasons: ['spring'],           rarity: 0, shape: 'root',   icon: 'potato',
      c: { leaf: '#5fae5f', leafD: '#478f4d', fruit: '#d9b27c', fruitD: '#b88f5a' } },
    { id: 'cabbage',    name: 'กะหล่ำปลี',       en: 'Cabbage',      days: 5, regrow: 0, sell: 90,  seed: 40,  seasons: ['spring', 'autumn'], rarity: 1, shape: 'ground', icon: 'cabbage',
      c: { leaf: '#9be08e', leafD: '#6fbf6a', fruit: '#c9f0b4', fruitD: '#8fd18a' } },
    { id: 'tomato',     name: 'มะเขือเทศ',       en: 'Tomato',       days: 6, regrow: 2, sell: 55,  seed: 30,  seasons: ['summer'],           rarity: 0, shape: 'bush',   icon: 'tomato',
      c: { leaf: '#5fae5f', leafD: '#478f4d', fruit: '#ef6a6a', fruitD: '#d24d56' } },
    { id: 'strawberry', name: 'สตรอว์เบอร์รี',   en: 'Strawberry',   days: 5, regrow: 2, sell: 70,  seed: 35,  seasons: ['spring'],           rarity: 1, shape: 'bush',   icon: 'strawberry',
      c: { leaf: '#6fbf6a', leafD: '#52a259', fruit: '#ff6b81', fruitD: '#e04a66' } },
    { id: 'pumpkin',    name: 'ฟักทอง',          en: 'Pumpkin',      days: 7, regrow: 0, sell: 150, seed: 60,  seasons: ['autumn'],           rarity: 1, shape: 'ground', icon: 'pumpkin',
      c: { leaf: '#6fbf6a', leafD: '#52a259', fruit: '#f6a04a', fruitD: '#df8530' } },
    { id: 'corn',       name: 'ข้าวโพด',         en: 'Corn',         days: 6, regrow: 3, sell: 50,  seed: 30,  seasons: ['summer', 'autumn'], rarity: 0, shape: 'tall',   icon: 'corn',
      c: { leaf: '#7fcf6e', leafD: '#5aa95e', fruit: '#ffd95a', fruitD: '#f0b83a' } },
    { id: 'watermelon', name: 'แตงโม',           en: 'Watermelon',   days: 7, regrow: 0, sell: 140, seed: 55,  seasons: ['summer'],           rarity: 1, shape: 'ground', icon: 'watermelon',
      c: { leaf: '#6fbf6a', leafD: '#52a259', fruit: '#5fbf6e', fruitD: '#3f9a52' } },
    { id: 'sunflower',  name: 'ทานตะวัน',        en: 'Sunflower',    days: 5, regrow: 0, sell: 80,  seed: 40,  seasons: ['summer', 'autumn'], rarity: 1, shape: 'tall',   icon: 'sunflower',
      c: { leaf: '#6fbf6a', leafD: '#52a259', fruit: '#ffd95a', fruitD: '#8a5a3c' } },
    { id: 'blueberry',  name: 'บลูเบอร์รี',       en: 'Blueberry',    days: 6, regrow: 2, sell: 65,  seed: 45,  seasons: ['summer'],           rarity: 2, shape: 'bush',   icon: 'blueberry',
      c: { leaf: '#5fae7f', leafD: '#478f64', fruit: '#6f7fe8', fruitD: '#4f5fc8' } },
    { id: 'goldenflower', name: 'ดอกไม้ทอง',     en: 'Golden Flower', days: 8, regrow: 0, sell: 300, seed: 120, seasons: ['spring', 'summer', 'autumn'], rarity: 3, shape: 'flower', icon: 'goldenflower',
      c: { leaf: '#6fbf6a', leafD: '#52a259', fruit: '#ffd24a', fruitD: '#f0a82a' } }
  ];
  L.CROP = {};
  L.CROPS.forEach(function (c) { L.CROP[c.id] = c; });

  L.MISC = {
    fiber: { id: 'fiber', name: 'เส้นใยหญ้า', sell: 2, desc: 'เส้นใยจากหญ้ารก' },
    feed:  { id: 'feed',  name: 'อาหารสัตว์ (ฟาง)', sell: 0, buy: 12, desc: 'ใช้ให้อาหารสัตว์ในฟาร์ม (ระบบสัตว์มาใน Phase 5)' }
  };
  // ของตกแต่ง: ซื้อเก็บไว้ได้ตอนนี้ วางจริงใน Phase 7
  L.DECO = [
    { id: 'tree',   name: 'ต้นไม้เล็ก',   buy: 120, desc: 'ต้นกล้าสำหรับตกแต่งฟาร์ม' },
    { id: 'flower', name: 'กระถางดอกไม้', buy: 45,  desc: 'ดอกไม้สีหวาน' },
    { id: 'fence',  name: 'รั้วไม้',       buy: 20,  desc: 'รั้วไม้ 1 ช่วง' },
    { id: 'lamp',   name: 'โคมไฟ',        buy: 150, desc: 'โคมไฟเสาไม้ให้แสงอบอุ่น' },
    { id: 'path',   name: 'ทางเดินหิน',    buy: 15,  desc: 'แผ่นทางเดิน 1 ช่อง' },
    { id: 'chair',  name: 'เก้าอี้ไม้',    buy: 90,  desc: 'เก้าอี้นั่งเล่นหน้าบ้าน' }
  ];
  /* สัตว์ (Phase 5) */
  L.ANIMALS = [
    { id: 'chicken', name: 'ไก่',     price: 200, prod: 'egg',  every: 1, names: ['เจ้าไข่', 'ไก่แจ้', 'ปีกน้อย', 'ตุ๊กตา', 'ข้าวโพด'] },
    { id: 'cow',     name: 'วัว',     price: 800, prod: 'milk', every: 1, names: ['มูมู่', 'ลาเต้', 'ดอกหญ้า', 'นมสด'] },
    { id: 'sheep',   name: 'แกะ',     price: 600, prod: 'wool', every: 2, names: ['ปุยฝ้าย', 'สำลี', 'คลาวด์', 'ก้อนเมฆ'] },
    { id: 'rabbit',  name: 'กระต่าย', price: 500, prod: 'fur',  every: 3, names: ['ขนฟู', 'โมจิ', 'ซาลาเปา', 'ถั่วงอก'] }
  ];
  L.ANIMAL = {}; L.ANIMALS.forEach(function (a) { L.ANIMAL[a.id] = a; });
  L.BARN_CAPACITY = 8;
  L.PRODUCTS = {
    egg:  { id: 'egg',  name: 'ไข่ไก่',          sell: 50,  rarity: 0, from: 'ไก่' },
    milk: { id: 'milk', name: 'นมวัว',           sell: 120, rarity: 0, from: 'วัว' },
    wool: { id: 'wool', name: 'ขนแกะ',           sell: 150, rarity: 1, from: 'แกะ' },
    fur:  { id: 'fur',  name: 'ขนกระต่ายหายาก',  sell: 300, rarity: 2, from: 'กระต่าย' }
  };
  /* อาหาร/สูตร (ingredient: crop:<id> หรือ prod:<id> ใช้คุณภาพต่ำสุดก่อน) */
  L.FOODS = {
    salad:    { id: 'salad',    name: 'สลัดผัก',            sell: 280, energy: 30, ing: { 'crop:carrot': 1, 'crop:tomato': 1, 'crop:cabbage': 1 } },
    soup:     { id: 'soup',     name: 'ซุปแครอท',           sell: 260, energy: 35, ing: { 'crop:carrot': 2, 'prod:milk': 1 } },
    pasta:    { id: 'pasta',    name: 'พาสต้ามะเขือเทศ',    sell: 240, energy: 40, ing: { 'crop:tomato': 2, 'prod:egg': 1 } },
    pie:      { id: 'pie',      name: 'พายฟักทอง',          sell: 560, energy: 60, ing: { 'crop:pumpkin': 1, 'prod:egg': 1, 'prod:milk': 1 } },
    cake:     { id: 'cake',     name: 'เค้กสตรอว์เบอร์รี',  sell: 650, energy: 70, ing: { 'crop:strawberry': 2, 'prod:egg': 2, 'prod:milk': 1 } },
    omelette: { id: 'omelette', name: 'ไข่เจียวทอง',        sell: 400, energy: 50, ing: { 'prod:egg': 3, 'crop:corn': 1 } }
  };
  L.FOOD_LIST = ['salad', 'soup', 'pasta', 'pie', 'cake', 'omelette'].map(function (k) { return L.FOODS[k]; });
  L.DECO_BY = {}; L.DECO.forEach(function (d) { L.DECO_BY[d.id] = d; });
  // อัปเกรด (ซื้อได้ทีละระดับ)
  L.UPGRADES = {
    can: [{ price: 300, name: 'บัวรดน้ำ Lv2', desc: 'จุน้ำได้ 40' }, { price: 800, name: 'บัวรดน้ำ Lv3', desc: 'จุน้ำได้ 60' }],
    bag: [{ price: 400, name: 'กระเป๋าขยาย Lv2', desc: 'เพิ่ม 10 ช่อง' }, { price: 1000, name: 'กระเป๋าขยาย Lv3', desc: 'เพิ่มอีก 10 ช่อง' }]
  };
  var C = L.C;
  L.maxWater = function () { return C.WATER_LEVELS[(L.state && L.state.upg) ? L.state.upg.can : 0]; };
  L.invSlots = function () { return C.INV_SLOTS + C.BAG_BONUS[(L.state && L.state.upg) ? L.state.upg.bag : 0]; };
})(window.LBV);
