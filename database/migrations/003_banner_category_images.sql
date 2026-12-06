-- Ảnh thực tế (Wikimedia Commons) cho banner và danh mục
SET NAMES utf8mb4;
UPDATE banners SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/2023_Adidas_Yeezy_500_%281%29.jpg/960px-2023_Adidas_Yeezy_500_%281%29.jpg' WHERE id=1;
UPDATE banners SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Hoka_Bondi_8_-_chalk_violet.jpg/960px-Hoka_Bondi_8_-_chalk_violet.jpg' WHERE id=2;
UPDATE banners SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/My_three_of_sandals.jpg/960px-My_three_of_sandals.jpg' WHERE id=3;
UPDATE categories SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Skechers_Energy_2_-_Cruise_Control.jpg/960px-Skechers_Energy_2_-_Cruise_Control.jpg' WHERE slug='sneaker';
UPDATE categories SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Nike_Air_Max_Plus_%28604133-050%29.jpg/960px-Nike_Air_Max_Plus_%28604133-050%29.jpg' WHERE slug='sandal';
UPDATE categories SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Derby_shoe1.jpg/960px-Derby_shoe1.jpg' WHERE slug='giay-cong-so';
UPDATE categories SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Hoka_Bondi_8_-_chalk_violet.jpg/960px-Hoka_Bondi_8_-_chalk_violet.jpg' WHERE slug='giay-chay-bo';
UPDATE categories SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/A_Crocs_Black_Slippers.jpg/960px-A_Crocs_Black_Slippers.jpg' WHERE slug='dep';
UPDATE categories SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Dr._Martens_1460_02.jpg/960px-Dr._Martens_1460_02.jpg' WHERE slug='boot';
UPDATE categories SET image='https://upload.wikimedia.org/wikipedia/commons/9/92/Adidas_Copa_Mundial.jpg' WHERE slug='giay-bong-da';
UPDATE categories SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/2023_Buty_Nike_Air_Jordan.jpg/960px-2023_Buty_Nike_Air_Jordan.jpg' WHERE slug='giay-bong-ro';
UPDATE categories SET image='https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Old_friends.jpg/960px-Old_friends.jpg' WHERE slug='giay-leo-nui';
