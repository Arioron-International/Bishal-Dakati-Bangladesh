# Dhaka 3D model checklist

Everything in the 1:1 Dhaka map that still needs a hand-made model, generated from the game's own OSM data (`public/world/dhaka/`). Regenerate the numbers after each batch. The full per-building list is in [model-backlog.csv](model-backlog.csv).

**Rules for every model:** no real company, make, badge, airline or force emblem, no signage text or logos; brands, parties and politicians stay fictional. OSM data is © OpenStreetMap contributors (ODbL).

## 1. Scale of the job

| What | In the data | Modelled | Still to do |
|---|---:|---:|---:|
| Indexed heritage / monument landmarks | 116 | 30 | 86 |
| Named buildings (hospitals, malls, universities, hotels, etc.) | 7,610 | 141 | 7,469 |
| Mosques (footprints flagged as mosques) | 1,076 | 11 named | ~1,065 (use a mosque kit, see 6) |
| All other buildings (unnamed footprints) | ~542,000 | 0 | needs a modular building kit, not one-offs |
| Landmark models already in the game | 49 | 49 | |
| Vehicles | 7 types | 7 | see 6 for the missing Dhaka types |
| Roads / flyovers / bridges | 30,452 road segments, 407 elevated | procedural only | see 5 |
| Rail / metro | 203 segments (incl. Metro Line 6 viaduct) | procedural only | see 5 |
| Rivers, lakes, khals / parks | 95 water bodies (17 named) / 28 parks (about 10 named) | flat polygons | see 5 |

## 2. Already modelled (landmarks in the game)

`ahsan` Ahsan Manzil, `airport` Hazrat Shahjalal International Airport, `airport3` Shahjalal Airport Terminal 3, `aparajeyo` Aparajeyo Bangla, `bangabandhumuseum` Bangabandhu Memorial Museum, `bangabhaban` Bangabhaban, `bashundhara` Bashundhara City, `bbhq` Bangladesh Bank Tower, `bicc` Bangabandhu International Conference Center, `brac_uni` BRAC University, `btcl` Bangladesh Telecom Tower, `curzon` Curzon Hall, `dhakacollege` Dhaka College, `dncc` DNCC Nagar Bhaban, `ganabhaban` Ganabhaban, `hatirjheel` Hatirjheel Amphitheatre, `kamalapur` Kamalapur Railway Station, `lalbagh` Lalbagh Fort, `liberationmuseum` Liberation War Museum, `mirpurzoo` Bangladesh National Zoo Gate, `mridhamosque` Khan Mohammad Mridha Mosque, `mukarram` Baitul Mukarram National Mosque, `nationallibrary` National Library of Bangladesh, `nationalmuseum` Bangladesh National Museum, `newmarket` New Market City Complex, `nogor` Nogor Bhaban (DSCC), `northbrook` Northbrook Hall (Lalkuthi), `oldhighcourt` Old High Court Building, `osmani` Osmani Memorial Auditorium, `rajdhani` Rajdhani Super Market, `raju` Anti-Terrorism Raju Memorial Sculpture, `renaissance` Renaissance Dhaka Hotel, `rosegarden` Rose Garden Palace, `ruplal` Ruplal House, `ruposhi` Ruposhi Bangla Hotel, `sadarghat` Sadarghat River Terminal, `sangsad` Jatiya Sangsad Bhaban, `satgambuj` Seven Domed Mosque, `scimuseum` National Museum of Science & Technology, `shaheedminar` Central Shaheed Minar, `sher_e_bangla` Sher-e-Bangla National Cricket Stadium, `shilpakala` Fine Arts Building, `sonargaon` Pan Pacific Sonargaon Hotel Dhaka, `ssmch` Shaheed Suhrawardi Medical College & Hospital, `starmosque` Star Mosque, `supremecourt` Supreme Court of Bangladesh, `threeleaders` Mausoleum of Three Leaders, `tsc` Teacher-Student Centre (TSC), `westin` Westin Hotel Dhaka

Vehicles: rickshaw, CNG auto, microbus, local bus, painted truck, police pickup, sedan.

## 3. Tier 1: heritage and monument landmarks still to do

From the 116 landmarks indexed in `index.json`. Coordinates are game metres (x east, z south).

### monument (22 to do of 26)

- [ ] Tomb of Ziaur Rahman / জিয়াউর রহমানের সমাধি (-1511, -2499)
- [ ] Balaka (2433, 1761)
- [x] Central Shaheed Minar / কেন্দ্রীয় শহীদ মিনার (371, 1856)
- [ ] Nimtoli Tragedy (830, 2356)
- [ ] Dhaka Mohila Polytechnic Institute Shahid Minar (-1703, -4052)
- [x] Dhaka College Shahid Minar (-976, 979)
- [ ] Shaheed Minar (3335, 5215)
- [ ] Ittefaq Circle (2790, 2475)
- [ ] Nur Hosen Chottor (Zero Point) (1788, 1805)
- [ ] Memory Eternal (-200, 1219)
- [ ] Shaheed Minar (-736, 261)
- [x] Shahid Minar (-1141, 885)
- [ ] Shaheed Minar (-1005, 730)
- [ ] Shahid Minar (203, 2414)
- [ ] Wills Little Flower School and College language martyrs monument (1479, 639)
- [ ] ECB Chottor (44, -8686)
- [ ] B.A.F. Information & Selection Center (-369, -3098)
- [ ] The Glory of Allah (-3258, -1454)
- [x] Anti Terrorism Raju Memorial Sculpture (273, 1255)
- [ ] Xxx (-2682, -7780)
- [ ] Shahid minar (-3500, -4197)
- [ ] Dhanmondi Govt. Boys' High Schoole Shahid Minar (-1838, -1480)
- [ ] Mirpur 1 Squre (-3839, -6177)
- [ ] Central Shaheed Minar (-1706, -6968)
- [ ] Glory of Nameera (-3472, -2037)
- [ ] Pilkhana No. 4 Gate (-1706, 642)

### attraction (21 to do of 25)

- [ ] Snakes / সাপের খাচা (-4832, -7931)
- [ ] Guinea Pig (-5018, -7460)
- [ ] Greater Flamingo (-4860, -7583)
- [ ] Oriental Pied Hornbill Cage (-4744, -7756)
- [ ] Donkey cage / গাধার খাচা (-4988, -7779)
- [ ] Estuarine Crocodile cage (-4947, -7804)
- [x] Monkey Cage / বানরের খাঁচা (-4742, -7579)
- [ ] Royal Bengal Tiger Cage / রয়েল বেঙ্গল বাঘের খাচা (-4652, -7939)
- [ ] Samber Deer Cage / সাম্বার হরিণের খাচা (-4671, -7834)
- [ ] Sea-lion Cage (-4995, -7532)
- [ ] Baboons / বেবুন (-4788, -7956)
- [ ] Lesser Adjutant Cage (-4747, -7733)
- [ ] Orix Cage (-5159, -7444)
- [ ] Peafowl Cage / ময়ূরের খাচা (-4872, -7937)
- [ ] Black Necked Stork Cage / কালোগলা মানিকজোড় খাচা (-4726, -7756)
- [ ] Gojmahal (-2942, 885)
- [x] SAARC Fountain / সার্ক ফোয়ারা (24, -649)
- [ ] 10 Number Gol Chakkar (-2481, -6973)
- [ ] Dhaka Oxford International College / ঢাকা অক্সফোর্ড ইন্টারন্যাশনাল কলেজ (2062, -133)
- [x] Spotted Deer / চিত্রা হরিণ (-4725, -7540)
- [ ] path contiunes (-3307, 2704)
- [x] Ahsan Manzil (1340, 3918)
- [ ] Botanical Garden Gate 4 (-4200, -8835)
- [ ] Fitnation Gym Armanitola, South Bangla bank building, K.P Koilash Ghosh lane, Dhaka (1148, 3350)
- [ ] Villa of Wazed Mia (-1588, -82)

### memorial (13 to do of 19)

- [ ] BUET Shahid Minar (-116, 1976)
- [x] World War Memorial (356, 1358)
- [x] Aparajeyo Bangla / অপরাজেয় বাংলা (-60, 1128)
- [ ] Statue of Master Da Surya Sen (-173, 868)
- [x] Dr. Milon Smirti / ড. মিলন স্মৃতি (243, 1227)
- [ ] Shahid Minar / শহীদ মিনার (-1786, -3021)
- [ ] private graveyard (-3014, 554)
- [ ] Shaheed Minar (-2034, -7214)
- [ ] স্বাধীনতা সংগ্রাম (-59, 1711)
- [ ] Asad Gate / আসাদ গেট (-2066, -1783)
- [ ] Memorial Of Siraj Mia (3543, -3299)
- [ ] Founder of Badda Alatunnesa (3128, -3598)
- [x] Shohid Minar (935, 3183)
- [ ] Moder Gorob / মোদের গরব (421, 1524)
- [ ] শহীদ মিনার (-924, 1228)
- [ ] Payra Chattar (736, 3199)
- [x] Sudhanshu Bhushan Bose Memorial (253, 1403)
- [x] Road Accident Memorial (Mishuk-Monir Memorial) / মিশুক-মনির রোড অ্যাকসিডেন্ট মেমোরিয়াল (222, 1425)
- [ ] Notre Dame College Shahid Minar (2862, 1514)

### museum (9 to do of 12)

- [ ] Zoology Museum (1698, 3865)
- [ ] Postal Museum (1818, 1733)
- [ ] Dhaka Kendro (2273, 4473)
- [ ] International Mother Language Museum (1140, 936)
- [x] Nogor Jadughor (1541, 2231)
- [x] Liberation War Museum (-2394, -3492)
- [ ] Bangladesh Military Museum (-699, -2178)
- [ ] Liberation War Museum of Bangladesh Police (2672, 527)
- [ ] Language Martyr Abul Barakat Memory Museum and Library, Museum, Polashi Mor, Zahir Raihan Rd, Dhaka (-345, 1802)
- [ ] Old High Court Gate, Historical landmark (1086, 1693)
- [ ] Hero Gate (1007, -7410)
- [x] জুলাই গণঅভ্যুত্থান স্মৃতি জাদুঘর (-1965, -2356)

### archaeological_site (4 to do of 8)

- [ ] Boro Katra (228, 3244)
- [ ] Rebati Mohan Lodge (2599, 4345)
- [x] Ruplal House (2086, 4435)
- [ ] Choto Katra (328, 3431)
- [x] Khan Mohammad Mridha Mosque (-898, 2554)
- [x] Lalkuthi / লালকুঠি (1993, 4365)
- [ ] Nimtoli Deuri (969, 2162)
- [x] Lalbagh Fort (-490, 2782)

### pillory (5 to do of 8)

- [ ] Naya Bazaar, Historical landmark, Dholaikhal Rd, Dhaka (1601, 3262)
- [ ] Ahsanullah Hall Saheed minar, Ahsanullah Hall, Shahid Smirti Hall Connecting Road, Dhaka (-67, 2063)
- [ ] Shahidul Islam (Chunnu) Memorial, Historical landmark, University of, Dhaka (-375, 1284)
- [x] Charukola, Bokultola, Historical landmark, Faculty of Fine Art, University of Dhaka, Dhaka (190, 896)
- [x] Hakim Chattar - Historical landmark, University of Dhaka, Dhaka (190, 1209)
- [x] Historic Bottola Premises, Historical landmark, Nilkhet Rd, Dhaka (-67, 1153)
- [ ] Ahmed Sofa Chottor, Bottola, Historical landmark, Sonargaon Road, Dhaka (-161, 515)
- [ ] Shahid Faruq point, Historical landmark (653, -4474)

### castle (4 to do of 5)

- [x] Bangabhaban / বঙ্গভবন (2570, 2286)
- [ ] Accenture Bangladesh Limited (2713, -5061)
- [ ] bir muktijoddha nur islam communder chottor (454, 4729)
- [ ] Shyamlima Gate of Ramna Park (1095, 842)
- [ ] Sardar Bhaban সরদার ভবন (2244, 3494)

### tomb (1 to do of 4)

- [x] Mausoleum of Painter Zainul Abedin (176, 976)
- [x] Mausoleum of Painter S.M. Sultan (182, 976)
- [x] Mausoleum of Kazi Nazrul Islam (178, 986)
- [ ] Shanto's home (-1611, -6386)

### yes (1 to do of 2)

- [x] ঐতিহাসিক বটতলা (-90, 1148)
- [ ] Central Law College / সেন্ট্রাল ল' কলেজ (1748, 935)

### viewpoint (2 to do of 2)

- [ ] Emran-Habib (-2975, 115)
- [ ] Botanical Eastern Lake View (-4403, -8210)

### city_gate (2 to do of 2)

- [ ] Dr. Fazle Rabbi Hall Gate (259, 2196)
- [ ] Dhaka Medical College Hospital Emergency Gate, Emergency Gate Rd, Dhaka (648, 2075)

### wayside_shrine (1 to do of 1)

- [ ] Uttar Kutubkhali Jame Masjid (4904, 3856)

### cannon (0 to do of 1)

- [x] Bibi Mariam Cannon / বিবি মরিয়ম কামান (1471, 1973)

### manor (1 to do of 1)

- [ ] Kishoreganj House of Gulshan Nogor (-1044, 560)

## 4. Tier 2: named buildings by type (top 15 unmodelled by footprint; full list in the CSV)

### Other named building: 4,465 to do (58 done)

- [ ] Jamuna Future Park (3136.9, -7658.7) 19.2 m, 45,377 m²
- [ ] Salimullah Muslim Hall (-246.6, 1616.9) 6.4 m, 18,110 m²
- [ ] Hajj Camp (1906.3, -11765.2) 41.6 m, 11,086 m²
- [ ] BUET Old Academic Building (OAB) (-9.9, 1792.3) 48 m, 10,737 m²
- [ ] NAC (North Academic Building) (3356.9, -7868.8) 35.2 m, 10,199 m²
- [ ] JW Marriott (2967.2, -7736.5) 38.4 m, 7,963 m²
- [ ] CAAB MT (801.8, -12345.3) 19.2 m, 7,204 m²
- [ ] BIMAN MT (909.3, -12160.5) 22.4 m, 7,163 m²
- [ ] Shishu Mela Children's Park (-2559.6, -3206.4) 28.8 m, 5,359 m²
- [ ] uiu (5785.9, -5958.0) 41.6 m, 5,286 m²
- [ ] Aarong (557.7, -2426.1) 41.6 m, 4,303 m²
- [ ] মশুরীখোলা দরবার শরীফ (2819.9, 3353.1) 22.4 m, 4,158 m²
- [ ] 1 (3904.2, -7283.8) 38.4 m, 4,077 m²
- [ ] Under Constructions (-872.0, 215.1) 25.6 m, 3,993 m²
- [ ] Shapnocura (30.0, -6750.6) 28.8 m, 3,946 m²

### Mall / market / shopping: 698 to do (18 done)

- [ ] Centrepoint (1319.6, -11995.2) 48 m, 13,756 m²
- [ ] Bongo Bazar Shopping Complex (1324.1, 2228.4) 35.2 m, 8,327 m²
- [ ] SKS Tower (386.4, -3822.1) 28.8 m, 6,888 m²
- [ ] Dhaka Trade Center (1871.7, 2271.8) 12.8 m, 6,868 m²
- [ ] City Corporation Market (-2316.4, -7743.5) 16 m, 6,762 m²
- [ ] South Plaza (-1456.7, -1853.2) 3.2 m, 5,709 m²
- [ ] Gulshan 1 DNCC Mall (2315.1, -3948.0) 41.6 m, 5,566 m²
- [ ] Mirpur Vehicle Inspection Center (VIC) (-1844.6, -6748.7) 19.2 m, 5,034 m²
- [ ] Saidabad Super Market (3382.5, 3090.6) 35.2 m, 4,698 m²
- [ ] DIT Market (232.1, -855.8) 38.4 m, 4,432 m²
- [ ] Shahid Abu Sayed International Convention Centre (357.0, 214.2) 25.6 m, 4,353 m²
- [ ] Gulshan Shopping Center (2383.7, -3977.0) 28.8 m, 4,267 m²
- [ ] Sundarbon Square Super Market (1857.8, 2363.0) 12.8 m, 4,221 m²
- [ ] New Market (-893.1, 1131.2) 3.2 m, 3,966 m²
- [ ] New Market (-915.4, 1204.7) 3.2 m, 3,674 m²

### Mosque / religious: 500 to do (11 done)

- [ ] Fakihul Millat Abdur Rahman Jame Masjid (7221.7, -7710.3) 38.4 m, 3,939 m²
- [ ] Darus Salaam Furfura Sharif Jame Mosque (-3891.3, -3623.3) 22.4 m, 3,512 m²
- [ ] Kakrail Mosque (1083.4, 781.4) 19.2 m, 3,501 m²
- [ ] There is also a Yatim Khana Adjacent To This Mosque. (-483.9, -14131.1) 51.2 m, 2,916 m²
- [ ] BAF Central Mosque (-152.3, -9841.0) 28.8 m, 2,706 m²
- [ ] UIU Mosque (5615.4, -6146.7) 25.6 m, 2,666 m²
- [ ] Gausul Azam Masjid (1635.6, -4056.0) 51.2 m, 2,360 m²
- [ ] Baitul Aman Jame Mosque (-1448.1, -43.7) 48 m, 2,245 m²
- [ ] Nurani Jame Masjid (-3256.6, -7159.7) 48 m, 1,942 m²
- [ ] Satmasjid Supermarket (-3273.3, -1487.8) 48 m, 1,696 m²
- [ ] Dhanmondi Eidgah Mosque (-1874.1, 99.7) 19.2 m, 1,604 m²
- [ ] Baitus-Saraf Jame Mosque (-418.0, -1838.5) 19.2 m, 1,576 m²
- [ ] Gulshan Central Masjid (Azad Masjid) (2198.8, -5096.6) 28.8 m, 1,517 m²
- [ ] Lalmatia Jame Mosque (Bibir Masjid) (-2775.5, -1267.7) 35.2 m, 1,499 m²
- [ ] Road Building Central Jame Mosque (1376.4, -2312.1) 6.4 m, 1,427 m²

### Government / office / bank: 365 to do (13 done)

- [ ] GPO (1858.9, 1659.1) 22.4 m, 9,115 m²
- [ ] National Board Of Revenue (NBR) (1645.4, 964.6) 44.8 m, 8,000 m²
- [ ] Supreme Court Annex Building (882.0, 1327.2) 6.4 m, 6,950 m²
- [ ] BAF Officers Club (-167.8, -3098.3) 40 m, 5,653 m²
- [ ] United Group Office (6649.9, -6408.6) 48 m, 4,593 m²
- [ ] Sadharon Bima Corporation (2723.8, 1978.7) 28.8 m, 3,998 m²
- [ ] National Board of Revenue (-2219.9, -3428.1) 38.4 m, 3,686 m²
- [ ] Railway head office (3361.3, 2190.6) 25.6 m, 3,264 m²
- [ ] pm office (-91.7, -2751.4) 35.2 m, 3,190 m²
- [ ] Bangladesh Navy Headquarter (1083.0, -6558.8) 32 m, 3,142 m²
- [ ] Bangladesh Public Service Commission (-1803.9, -3991.4) 25.6 m, 3,024 m²
- [ ] Army Golf Club (2119.7, -8290.0) 35.2 m, 2,889 m²
- [ ] Supreme Court Bar Association Building (897.4, 1449.3) 19.2 m, 2,802 m²
- [ ] BTRC (Bangladesh Telecommunication Regulatory Commission) (-1675.7, -3562.0) 44.8 m, 2,724 m²
- [ ] Bangladesh Bureau of Statistics (BBS (-1733.4, -3999.7) 32 m, 2,662 m²

### University / college: 362 to do (16 done)

- [ ] Dr. Muhammad Shahidullah Hall, Dhaka University (877.4, 2009.7) 9.6 m, 6,683 m²
- [ ] Fazlul Haque Muslim Hall, Dhaka University (1075.1, 1971.3) 9.6 m, 6,079 m²
- [ ] Bhaban -2 (-658.7, 1606.5) 35.2 m, 5,648 m²
- [ ] Ahsanullah University of Science and Technology (AUST) (1411.1, -2174.1) 36 m, 5,240 m²
- [ ] Mokarram Hossain Khandakar Bhaban (563.9, 1756.1) 25.6 m, 3,753 m²
- [ ] Bangladesh Jute Research Institute (-1379.8, -1395.4) 32 m, 3,532 m²
- [ ] Bangladesh University (-2583.2, -1947.9) 22.4 m, 3,505 m²
- [ ] Bangladesh-Korea technical Training Institute (-4141.3, -3994.0) 12.8 m, 3,480 m²
- [ ] Latif Hall, DPI (941.4, -1754.7) 48 m, 3,474 m²
- [ ] Mohammandpur Goverment College (-2775.1, -971.3) 22.4 m, 3,315 m²
- [ ] Housing and Building Research Institute (-3994.2, -4119.8) 16 m, 3,300 m²
- [ ] Bangladesh International School and College (68.6, -7464.2) 32 m, 3,272 m²
- [ ] Sarak Bhaban, Roads & Highways Department Head Office (1584.5, -2244.3) 38.4 m, 3,135 m²
- [ ] Dhaka Govt. Polytechnic Institute (688.6, -1679.4) 12.8 m, 2,731 m²
- [ ] Southeast University (1195.6, -2772.6) 38.4 m, 2,715 m²

### School: 262 to do (2 done)

- [ ] HURDCO International School (3280.2, -7498.8) 51.2 m, 8,165 m²
- [ ] Glenrich International School, Satarkul (6358.3, -5360.3) 28.8 m, 4,405 m²
- [ ] Nawabpur Government High School (2055.3, 2455.7) 38.4 m, 3,613 m²
- [ ] Millennium International School (-3781.6, 346.3) 41.6 m, 3,204 m²
- [ ] Viquarunnisa Noon School Jr. Section (1397.9, -9.4) 38.4 m, 3,100 m²
- [ ] Uttara girls school field (1074.9, -14300.6) 48 m, 2,803 m²
- [ ] Monipur High School - Branch 3 (-1828.6, -5617.9) 41.6 m, 2,636 m²
- [ ] School Building (-1208.1, 874.9) 6.4 m, 2,604 m²
- [ ] Khilgaon RAB 3 Training School (3024.8, -251.7) 32 m, 2,475 m²
- [ ] UCEP Hesamuddin Ahmed School (-4284.5, -1381.7) 51.2 m, 2,391 m²
- [ ] BCSIR High School (-664.6, 414.3) 22.4 m, 2,096 m²
- [ ] BCIC School (-4473.1, -7313.5) 35.2 m, 2,028 m²
- [ ] Dhaka Cotton Mill Adarsha High School (3447.9, 5629.4) 6.4 m, 1,802 m²
- [ ] Sher-E-Bangla Nagar Government Girls' High School (-1940.3, -3322.8) 25.6 m, 1,705 m²
- [ ] American International School Dhaka (2713.6, -6268.1) 12.8 m, 1,536 m²

### Hospital / clinic / medical: 225 to do (6 done)

- [ ] National Institute of Diseases of the Chest (1752.9, -3612.2) 51.2 m, 13,584 m²
- [ ] Mugda Medical College & Hospital (3768.8, 1273.7) 28.8 m, 7,419 m²
- [ ] Kurmitola General Hospital (1674.1, -8313.8) 28.8 m, 6,297 m²
- [ ] Z.H Sikder hospital (-3474.0, 333.8) 41.6 m, 5,847 m²
- [ ] National Institute of Ophthalmology & Hospital (NIOH) (-2396.5, -3388.2) 35.2 m, 4,968 m²
- [ ] National Institute of Traumatology and Orthopaedic Rehabilitation (-2348.3, -3178.3) 6.4 m, 4,878 m²
- [ ] National Institute of Cardiovascular Diseases (-2480.0, -3034.0) 51.2 m, 4,250 m²
- [ ] BIHS General Hospital (-4095.0, -4241.1) 22.4 m, 4,159 m²
- [ ] National Institute of Traumatology and Orthopaedic Rehabilitation (-2390.2, -3218.2) 6.4 m, 3,840 m²
- [ ] Bangladesh Institute of Glass & Ceramic (653.9, -1530.1) 38.4 m, 3,586 m²
- [ ] United Hospital Limited (2300.8, -6726.2) 32 m, 3,582 m²
- [ ] Super Specialized Hospital, BSMMU (227.2, 385.7) 28.8 m, 3,564 m²
- [ ] Government Employees Hospital (1245.0, 2094.3) 32 m, 3,514 m²
- [ ] Armed Forces Medical College (1495.5, -8243.5) 32 m, 3,481 m²
- [ ] Sheikh Hasina National Institute of Burn & Plastic Surgery (860.7, 2207.4) 48 m, 3,230 m²

### Hotel / resort / residence: 175 to do (2 done)

- [ ] Rajanigandha Apartment (-3711.8, -7834.5) 35.2 m, 2,268 m²
- [ ] House Tutors' Resident (-522.1, 1192.6) 38.4 m, 2,247 m²
- [ ] Mohsin Hall Residencial Block I (-431.3, 1024.8) 19.2 m, 1,896 m²
- [ ] State Guest House Jamuna (716.3, 234.7) 6.4 m, 1,882 m²
- [ ] Dhaka Residential Mode (-2383.4, -2412.0) 44.8 m, 1,777 m²
- [ ] Joynagar Officers Apartment, Building-1 (-1048.9, -7188.1) 48 m, 1,301 m²
- [ ] Ministers' Apartments (1206.1, 417.6) 32 m, 1,228 m²
- [ ] Sky View Park City Apartment (2289.7, 488.3) 70.4 m, 1,180 m²
- [ ] Building 12 - Krishnochura-Shopnonagar Residential Area 2 (-1793.4, -9884.5) 48 m, 1,163 m²
- [ ] Building-14 (দোলনচাঁপা), Shopnonagar Residential Area-2 (-1787.6, -9800.6) 41.6 m, 1,142 m²
- [ ] Sky City Hotel Dhaka (1999.0, 71.2) 25.6 m, 1,110 m²
- [ ] Hotel Holiday Inn (706.1, -1109.6) 51.2 m, 1,087 m²
- [ ] Hotel Sundarban (-38.8, -551.6) 22.4 m, 1,045 m²
- [ ] Home Town Apartment (311.7, -211.4) 48 m, 1,006 m²
- [ ] Serenity Apartments (2766.1, -5218.3) 19.2 m, 957 m²

### Residential complex / housing: 175 to do (1 done)

- [ ] Bangladesh Rifles (BDR) Headquarter (-1706.1, 828.4) 35.2 m, 2,668 m²
- [ ] Junior Hostel (-2606.4, -2210.8) 6.4 m, 2,118 m²
- [ ] BKTTC Staff Quarter (-4306.4, -4090.2) 48 m, 2,000 m²
- [ ] Janata Housing (-3616.8, -6277.9) 25.6 m, 1,592 m²
- [ ] F Type Colony (-1830.2, -3434.3) 51.2 m, 1,398 m²
- [ ] Khanlodge (2393.6, -5498.6) 6.4 m, 1,041 m²
- [ ] MP Hostel 2 (-1580.7, -1517.1) 41.6 m, 979 m²
- [ ] Staff Colony (2792.1, 5230.2) 3.2 m, 978 m²
- [ ] MP Hostel (-1631.4, -1523.0) 41.6 m, 943 m²
- [ ] MP Hostel III (-1530.1, -1531.8) 41.6 m, 935 m²
- [ ] SSF Quarter, MP Hostel (-18.9, -2521.6) 48 m, 819 m²
- [ ] Sonali Bangla Girl's Hostel (-1594.0, -3989.4) 28.8 m, 767 m²
- [ ] Eastern Housing Limited (980.0, 2293.5) 32 m, 746 m²
- [ ] Shahid Muktijoddha Hostel (-1355.9, 820.3) 28.8 m, 706 m²
- [ ] Kalabagan Staff Quarter (-1044.5, -232.6) 38.4 m, 704 m²

### Industrial / factory / utility: 91 to do (0 done)

- [ ] Bangladesh Insulator and Sanitaryware Factory Ltd. (BISF) (-4247.7, -7287.4) 19.2 m, 45,999 m²
- [ ] Walton Hi-Tech Industries PLC (4556.5, -7797.7) 19.2 m, 6,423 m²
- [ ] SBG Industrial HQ (4479.1, -8049.6) 22.4 m, 5,516 m²
- [ ] Rupali Tannery (-2618.0, 1037.3) 25.6 m, 3,678 m²
- [ ] Radisson Blu Dhaka Water Garden (1606.3, -7964.5) 48 m, 3,451 m²
- [ ] Toba Garments (4035.4, -3068.8) 38.4 m, 3,046 m²
- [ ] Power Grid Company of Bangladesh Limited (3604.1, -2735.4) 57.6 m, 2,198 m²
- [ ] Bangla Tannery (-2657.2, 1207.9) 22.4 m, 2,117 m²
- [ ] Karim Tannery LTD (-2560.3, 1044.4) 25.6 m, 1,929 m²
- [ ] Postogola Oil Mill (3496.0, 5416.1) 9.6 m, 1,133 m²
- [ ] Dankuns Water (241.4, 128.2) 25.6 m, 1,079 m²
- [ ] Titas Gas (52.8, -719.9) 44.8 m, 1,025 m²
- [ ] Bay's Edgewater (2495.4, -5754.3) 35.2 m, 973 m²
- [ ] RMG Factory (-156.0, -1266.9) 22.4 m, 933 m²
- [ ] Four Brothers Garments (-5065.4, -2124.4) 19.2 m, 909 m²

### Transport / station / terminal: 63 to do (5 done)

- [ ] Kallyanpur 132/33kV Grid Station (-4634.7, -4188.7) 28.8 m, 5,611 m²
- [ ] Bangladesh Garment Manufacturers and Exporters Association (BGMEA) (-2307.6, -11502.4) 51.2 m, 3,612 m²
- [ ] 22 Tola Garment ( Standard Group) (-1828.4, -8568.5) 60.8 m, 2,229 m²
- [ ] Motijheel Metro Station (2639.2, 1750.6) 9.6 m, 2,156 m²
- [ ] Uttara North Metro Station (-2593.7, -13837.7) 28.8 m, 1,842 m²
- [ ] Brain Station 23, Mirpur DOHS Branch (-2735.4, -10285.9) 9.6 m, 1,325 m²
- [ ] Desco card vending station (1236.3, -13748.8) 3.2 m, 1,018 m²
- [ ] Infostation (2145.1, -3836.7) 20 m, 831 m²
- [ ] Mirpur 10 Metro Station (-2515.7, -7075.7) 44.8 m, 771 m²
- [ ] Metro Garden (-885.1, -1382.8) 35.2 m, 767 m²
- [ ] Salauddin CNG station (4292.0, 5424.3) 44.8 m, 759 m²
- [ ] Greenline Bus Terminal (2560.0, 255.8) 41.6 m, 698 m²
- [ ] Gulisthan Central Bus Terminal Mosjid (1975.8, 2288.7) 38.4 m, 666 m²
- [ ] Dhaka Airport Railway Station (1552.0, -11918.5) 28.8 m, 644 m²
- [ ] Mirpur 11 Metro Station (-2835.1, -8332.2) 41.6 m, 500 m²

### Culture / museum / library / media: 52 to do (9 done)

- [ ] Government Printing Press (777.0, -1944.3) 28.8 m, 9,721 m²
- [ ] Museum of Independence (557.9, 1111.7) 3.2 m, 6,351 m²
- [ ] Channel I TV / Impress (700.2, -2711.2) 44.8 m, 4,977 m²
- [ ] Purnima Cinema Hall (-75.2, -810.9) 25.6 m, 2,118 m²
- [ ] Science Library (636.4, 1729.2) 6.4 m, 2,058 m²
- [ ] Central Library Building I (191.6, 1118.7) 9.6 m, 1,710 m²
- [ ] Central Library Building II (214.7, 1168.7) 9.6 m, 1,563 m²
- [ ] Tennis Gallery (546.0, 574.0) 6.4 m, 1,544 m²
- [ ] NSU Auditorium (3453.9, -7918.2) 32 m, 1,530 m²
- [ ] Razmoni Cinema Hall (1646.1, 773.8) 48 m, 1,154 m²
- [ ] BIAM Foundation & Auditorium (390.5, -476.1) 41.6 m, 1,084 m²
- [ ] Ananda Cinema Hall (-296.4, -1410.1) 35.2 m, 1,052 m²
- [ ] Independent TV (1275.0, -2401.2) 20 m, 1,035 m²
- [ ] Lecture Theatre (-68.4, 1024.8) 12.8 m, 1,028 m²
- [ ] Library Building (3332.8, -2749.0) 19.2 m, 990 m²

### Sports / stadium / club: 36 to do (0 done)

- [ ] Shaheed Suhrawardi Indoor Stadium (-2709.1, -7476.5) 32 m, 5,702 m²
- [ ] BUET Gymnasium (-238.3, 2099.8) 22.4 m, 1,881 m²
- [ ] Dhaka Club Limited (432.1, 579.8) 44.8 m, 1,698 m²
- [ ] Wooden Floor Gymnasium (2204.4, 2029.6) 22.4 m, 1,670 m²
- [ ] Handball Stadium (2212.7, 1864.2) 32 m, 1,637 m²
- [ ] National Press Club (1410.3, 1612.7) 38.4 m, 1,627 m²
- [ ] International Club Dhaka (2081.6, -6741.8) 25.6 m, 1,336 m²
- [ ] Gulshan Club (1818.7, -5529.2) 38.4 m, 1,263 m²
- [ ] Abahoni Club (-2368.1, -574.7) 25.6 m, 1,112 m²
- [ ] Kabbadi Stadium (2129.7, 2054.2) 28.8 m, 864 m²
- [ ] Teacher's club (-238.8, 1854.8) 44.8 m, 863 m²
- [ ] Bangladesh Shooting Sports Federation Auditorium (2383.9, -3304.9) 19.2 m, 753 m²
- [ ] Corsa De Carena (-1733.4, -200.3) 19.2 m, 720 m²
- [ ] Mohamad Ali Boxing Stadium (2168.2, 2020.1) 28.8 m, 657 m²
- [ ] Ladies' Club Auditorium (712.3, -106.3) 44.8 m, 612 m²

## 5. Infrastructure

### Flyovers, bridges and ramps (81 names; 407 elevated segments, currently plain extruded decks)

Each needs: deck with parapets/barriers, piers/columns, expansion joints, lamps, ramp portals. Segment count in brackets.

- [ ] (unnamed ramp/flyover) [242]
- [ ] Moghbazar-Mouchak Flyover [12]
- [ ] Jatrabari-Gulistan Flyover [7]
- [ ] Khilgaon Flyover Loop [6]
- [ ] Dhaka Elevated Expressway [6]
- [ ] Purbachal Link Road [6]
- [ ] Road No. 203 [6]
- [ ] Babu Bazar Bridge(Buriganga 2nd Bridge) [5]
- [ ] Khilgaon Flyover [5]
- [ ] Kuril Flyover [5]
- [ ] Tejgaon Link Flyover [4]
- [ ] Outer Circular Road [4]
- [ ] Kalshi Flyover [4]
- [ ] Banani Bridge [3]
- [ ] Mirpur-Banani Flyover [3]
- [ ] Dhaka-Mawa Expressway [3]
- [ ] Malibagh Mouchak Flyover [3]
- [ ] Road 12 [2]
- [ ] Orphanage Road [2]
- [ ] Mohakhali Flyover [2]
- [ ] Azimpur Road [2]
- [ ] Gate No. 3 Road [2]
- [ ] Dhaka-Mymensingh [2]
- [ ] Dhaka - Demra Highway [2]
- [ ] Atish Depankar Road [2]
- [ ] BNP Bazar-Agargaon Water Tank Road [2]
- [ ] Pragati Sarani [2]
- [ ] New Airport Road [2]
- [ ] Shahid Tajuddin Ahmad Avenue flyover [2]
- [ ] Road No. 206 [2]
- [ ] Moghbazar Mouchak Flyover [2]
- [ ] 1st Bangladesh-China Friendship Bridge [2]
- [ ] 60 Feet Road [2]
- [ ] Road No. 122 [2]
- [ ] BRT Line 3 [2]
- [ ] Sayem Sobhan Anvir Road [2]
- [ ] Block E Road No 6 [1]
- [ ] Kamal Ataturk Avenue [1]
- [ ] Ibrahimpur Road [1]
- [ ] Road 9 [1]
- [ ] DIT Road [1]
- [ ] Shaheed Buddhijibi Bridge [1]
- [ ] Arichpur Masjid Road [1]
- [ ] Kutubbag goli [1]
- [ ] Road No. 8 [1]
- [ ] Tali Office - Bou Bazaar Road [1]
- [ ] Bamonsur Bridge [1]
- [ ] Varalia Bridge [1]
- [ ] Hazaribagh Moneswar Road [1]
- [ ] Company Ghat Setu [1]
- [ ] Noyatola Road [1]
- [ ] Malibagh Bazer Road [1]
- [ ] Banasree-Hatirjheel U Loop [1]
- [ ] Hatir Jheel Link Road [1]
- [ ] Nababerbag Road [1]
- [ ] S. Kamruzzaman Sharani [1]
- [ ] Molla bridge [1]
- [ ] Satarkul Bridge [1]
- [ ] Shahid Tazuddin Ahamed Avenue flyover [1]
- [ ] Hatirjheel-Karwanbazar Flyover [1]
- [ ] Dhaka-Mymensingh Highway [1]
- [ ] Bridge above Kallyanpur Khal [1]
- [ ] U-Loop [1]
- [ ] Buriganga 2nd Bridge [1]
- [ ] Road No. 4 [1]
- [ ] 60 Feet [1]
- [ ] Delta Hospital Parking lot [1]
- [ ] Puraton Panchtola Road [1]
- [ ] B Block Road [1]
- [ ] B Block [1]
- [ ] Bhandari Mor [1]
- [ ] Waterpolo BD Road [1]
- [ ] Shahid Tajuddin Ahmad Avenue Flyover [1]
- [ ] Shyamoli Road No. 1 [1]
- [ ] Balunodi Bridge [1]
- [ ] I Block Road 15 [1]
- [ ] Kadamtala Bridge [1]
- [ ] Polygon Technology Ltd. [1]
- [ ] Rahul Engineer Road [1]
- [ ] Kutur Goli Road [1]
- [ ] goli [1]

### Rail and metro

- [ ] (unnamed) (rail) [103 segments]
- [ ] (unnamed) (subway) [50 segments]
- [ ] Kamalapur-Tongi Railway (rail) [13 segments]
- [ ] Dhaka Metro Line 6 (subway) [12 segments]
- [ ] Kamolapur to Naryangonj rail line (rail) [10 segments]
- [ ] Mass Rapid Transit Line 6 (subway) [3 segments]
- [ ] Kamalapur - Tongi Railway (rail) [2 segments]
- [ ] Padma Bridge Rail Link (rail) [2 segments]
- [ ] Gendaria Station (proposed) [1 segments]
- [ ] Kamalapur Railway Station (station) [1 segments]
- [ ] Dhaka Cantonment (station) [1 segments]
- [ ] (unnamed) (station) [1 segments]
- [ ] Banani Rail Station (station) [1 segments]
- [ ] Farmgate Metro Station (station) [1 segments]
- [ ] Bijoy Sarani Metro Station (station) [1 segments]
- [ ] MRT Line 6 (subway) [1 segments]
- [ ] Metro Line 6 stations (Uttara North to Motijheel): viaduct, platform canopy, station buildings, escalator halls
- [ ] Kamalapur and other railway stations' platforms, footbridges, signal gantries, level crossings, rolling stock (intercity, commuter, metro train, freight)

### Water and parks (currently flat polygons)

Named water: Banani-Gulshan Lake, Dhanmondi Lake, Norai River, Ramchandrapur Khal, Zia Khal, উত্তর লেক, উত্তরা লেক, কর্ণতলী নদী, ক্রিসেন্ট লেক, গুলশান বারিধারা লেক, গুলশান-বাড্ডা লেক, চিড়িয়াখানা লেক, তুরাগ নদী, বুড়িগঙ্গা, মনপুরা, সংসদ ভবন লেক, হাতিরঝিল হ্রদ. Plus 73 unnamed. Needs: embankments, walkway/railings, ghat steps, bridges, boats (see 6), reeds, water-hyacinth, canal culverts (1,892 canal segments).

Named parks/cemeteries: Baridhara Park, Parliament Lawn, আজিমপুর কবরস্থান, ওসমানী উদ্যান, জিয়া উদ্যান, ধানমন্ডি লেক পার্ক, পূর্বাচল ইকো পার্ক, বনানী কবরস্থান, মিরপুর শহীদ বুদ্ধিজীবী কবরস্থান, রমনা পার্ক, সংসদ ভবন পার্ক, সোহরাওয়ার্দী উদ্যান. Needs: entrance gates, pavilions, bandstands, paths, benches, play equipment, boundary walls, tomb/grave kits for cemeteries.

### Other infrastructure still to model

- [ ] Hazrat Shahjalal Airport: runways, aprons, control tower, cargo area, aircraft (fictional liveries)
- [ ] Sadarghat and other ghats: pontoons, launch terminals, river ferries, cargo boats
- [ ] Bus terminals (Gabtoli, Mohakhali, Saidabad, Sayedabad), bus bays and shelters
- [ ] Footbridges / pedestrian overpasses and underpasses
- [ ] Traffic signal gantries, junction islands, roundabouts with monuments (e.g. Shapla Chattar)
- [ ] Toll plazas and Dhaka Elevated Expressway portals
- [ ] Power: pylons, substations, transformers; telecom towers
- [ ] Water: overhead tanks, pump stations; gas stations (fictional brand); CNG filling stations
- [ ] Police stations, fire stations, army/BGB camps, jails, embassies' compounds (generic, no emblems)
- [ ] Cemeteries (Banani, Azimpur, Mirpur martyrs' cemetery) and crematoria

## 6. Generic kits (one set of models, reused thousands of times)

These matter more than one-off landmarks for the city to feel right.

### Building archetypes (replace flat extrusions, ~542k footprints)

- [ ] Old Dhaka 3 to 5 storey shophouse with balconies and cloth awnings
- [ ] Mid-rise apartment block (6 to 10 storeys) with grilles, AC units, rooftop tanks
- [ ] High-rise glass/concrete tower variants (Gulshan/Banani/Motijheel)
- [ ] Low-rise informal housing, tin-roof bustee, bamboo and CI-sheet shacks (Korail, Karail, Bhashantek)
- [ ] Garment factory block, godown/warehouse, workshop shed
- [ ] School/college/madrasa block, clinic, small mosque, market hall
- [ ] Under-construction frame with bamboo scaffolding and rebar
- [ ] Rooftop clutter: water tanks, satellite dishes, solar panels, kite-flying parapets

### Mosque kit (1,076 mosques)

- [ ] Dome + single minaret, dome + four minarets, flat-roof neighbourhood mosque, Mughal-style three-dome, modern glass mosque, eidgah wall
- [ ] Prayer-hall interiors are not needed; exteriors and courtyards only

### Street furniture

- [ ] Street lamps (3 types), utility poles with transformer, telephone tangles, billboard frames, hoardings, banners and festoon lights
- [ ] Bus stops/shelters, footpath railings, road dividers/barriers, speed breakers, manholes, drain covers, bollards
- [ ] Traffic lights (3 variants), road signs (Bangla/English), zebra crossings, police booths and traffic-police umbrellas
- [ ] Rubbish bins and dumpsters, public toilets, water pumps (tubewells), tea stalls, fruit carts, footpath hawker stalls, paan shops, newspaper stands, ATM booths
- [ ] Rickshaw stands/garages, CNG stands, fuel pumps, signboards over shops
- [ ] Trees: rain tree, banyan, mango, coconut, krishnachura, palms, bamboo clumps, shrubs, banana plants; kash/hyacinth reeds

### Vehicles still missing

- [ ] Rickshaw van (cargo), pushcart/thela, bicycle, motorbike (commuter + ride-hail style, no brands), scooter
- [ ] Tempo/laguna/human hauler (CNG tempo), battery easy-bike (Nosimon/Tom-Tom style, generic), mini-truck, pickup (open), covered van
- [ ] Large bus types: double-decker, AC coach, staff bus, school bus; city bus variants (more liveries)
- [ ] Lorry/truck variants: 6-wheeler, container, tanker, dump truck, cement mixer, brick truck
- [ ] Ambulance, fire engine, army truck, prison van, police jeep, RAB-style van (no emblems), politician SUV, taxi cab, Pajero-style 4x4, hatchback, sedan variants
- [ ] Tractor, bulldozer, excavator, road roller, crane (construction)
- [ ] Boats: passenger launch, wooden nouka/sampan, trawler, engine-boat, cargo barge, ferry, speedboat
- [ ] Trains: intercity, commuter DMU, metro train, freight wagon
- [ ] Aircraft: passenger jets (fictional airline), helicopters, cargo plane

### People and animals

- [ ] Character variants: men/women/children, lungi/panjabi/saree/shalwar/burqa/school uniforms/office wear, rickshaw-puller, vendor, beggar, traffic police, students, labourers, porters (coolie), tea-seller
- [ ] Crowd behaviour props: umbrellas, shopping bags, baskets, backpacks, prayer caps
- [ ] Animals: crows, stray dogs, cats, goats, cows, pigeons, sparrows, sacrificial cattle market props (Eid)

### Props and set dressing

- [ ] Market goods (vegetables, fish, meat stalls), clothes racks, book stalls (Nilkhet), spice sacks
- [ ] Festival props: Pohela Boishakh stages, Eid cattle markets, Durga Puja pandals, rally stages, flags (generic), kite sellers
- [ ] Construction props: bamboo scaffolds, brick piles, sand heaps, cranes, tarps, barriers
- [ ] Weather/atmosphere meshes: waterlogged streets, puddles, garbage piles, drains, power-cut generators

## 7. Suggested order

1. Finish the heritage/monument tier (section 3).
1. Landmark-class named buildings: hospitals, universities, malls, hotels, government HQs, stadiums (section 4 lists the biggest first).
1. Flyovers, bridges and Metro Line 6 (section 5): they dominate the skyline and driving routes.
1. Building archetype kit + mosque kit, swapped in by footprint size, height and district.
1. Street furniture and vehicle fleet (section 6).
1. Boats, trains, aircraft.
