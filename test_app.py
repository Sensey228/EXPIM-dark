from contextlib import closing
from unittest import TestCase
from unittest.mock import patch
from app import app, connect, insert, report


class Accounting(TestCase):
    def setUp(self):
        config = patch.dict(app.config, DB=':memory:')
        config.start()
        self.addCleanup(config.stop)

    def test_example(self):
        with closing(connect()) as db:
            view = report(db, '2026-12-01','2026-12-07')
            self.assertEqual([view['t'][k] for k in ('revenue','cost','expense','profit')],
                             [690000,400000,129000,161000])
            self.assertEqual(view['balance'],280000)
            self.assertEqual([r['cost'] for r in view['sales']], [180000,100000,120000])
            self.assertEqual([r['profit'] for r in view['sales']], [65000,20000,76000])

    def test_backdated_receipt_and_window(self):
        with closing(connect()) as db:
            insert(db, dict(name='Товар А',day='2026-12-02',qty='2',price='900.25'))
            view = report(db,'2026-12-06','2026-12-06')
            self.assertEqual(view['t']['cost'],90025)
            self.assertEqual(view['balance'],600000)
            self.assertEqual(len(view['sales']),1)

    def test_sale_and_future_deficit(self):
        client = app.test_client()
        sale = dict(name='Товар А',day='2026-12-08',qty='1',price='1000.01',market='WB')
        self.assertEqual(client.post('/', data=sale).status_code,303)
        # Enough on 04.12, but an existing sale on 06.12 would fail.
        response = client.post('/',data=dict(sale,day='2026-12-04',qty='2'))
        self.assertEqual(response.status_code,422)
        self.assertIn('2026-12-06',response.get_data(as_text=True))
        self.assertEqual(client.post('/',data=dict(sale,price='1.001')).status_code,422)


    def test_duplicate_confirmation(self):
        client = app.test_client()
        data = dict(day='2026-12-01', name='Товар А', qty='1', price='800')
        response = client.post('/',data=data)
        self.assertEqual(response.status_code,409)
        self.assertEqual(response.json['duplicate'],1)
        self.assertEqual(client.post('/',data=dict(data,confirm_id='1')).status_code,303)

    def test_products_and_loss(self):
        from app import series
        with closing(connect()) as db:
            data = dict(day='2026-12-08',qty='1',price='80',create='1')
            with self.assertRaises(ValueError):
                insert(db,dict(data,new_name='Товар A'))
            db.rollback()
            insert(db,dict(data,new_name='Чай'))
            insert(db,dict(day='2026-12-09',name='Чай',qty='1',market='WB',price='60'))
            view=report(db,'2026-12-08','2026-12-09')
            points=series(view['sales'],'2026-12-08','2026-12-09')
            self.assertEqual([x['profit'] for x in points],[0,-2000])

