from collections import defaultdict, deque
from contextlib import closing
from datetime import date, timedelta
import unicodedata
from pathlib import Path
import os
import re
import sqlite3

from flask import Flask, render_template, request, redirect, url_for

ROOT = Path(__file__).resolve().parent
app = Flask(__name__)
app.config.update(DB=os.getenv('EXPIM_DB', ROOT/'expim.sqlite'), MAX_CONTENT_LENGTH=16384,
                  TRUSTED_HOSTS=['localhost', '127.0.0.1'])
SCHEMA = (ROOT/'schema.sql').read_text(encoding='utf8')
REPORT = (ROOT/'report.sql').read_text(encoding='utf8')
FIELDS = 'qty revenue cost fee shipping ads expense profit'.split()


def connect():
    db = sqlite3.connect(app.config['DB'])
    db.row_factory = sqlite3.Row
    db.executescript(SCHEMA)
    db.execute('BEGIN IMMEDIATE')
    if not db.execute('SELECT 1 FROM product').fetchone():
        db.executescript("""
        BEGIN IMMEDIATE;
        INSERT OR IGNORE INTO product VALUES (1,'Товар А'),(2,'Товар Б');
        INSERT OR IGNORE INTO movement VALUES
          (1,'2026-12-01',1,NULL,1,80000,0,0,0),
          (2,'2026-12-03',1,NULL,3,100000,0,0,0),
          (3,'2026-12-04',2,NULL,5,60000,0,0,0),
          (4,'2026-12-05',1,'Ozon',2,150000,30000,10000,15000),
          (5,'2026-12-06',1,'WB',1,150000,15000,5000,10000),
          (6,'2026-12-07',2,'Ozon',2,120000,24000,12000,8000);
        """)
    db.commit()
    return db


def fifo(db, end):
    db.execute('DELETE FROM temp.allocation')  # derived scratch rows for this connection
    queues, parts = defaultdict(deque), defaultdict(list)
    receipts = []
    for row in db.execute("""SELECT m.*,p.name FROM movement m JOIN product p
                             ON p.id=m.product_id WHERE day<=?
                             ORDER BY day,market IS NOT NULL,m.id""", (end,)):
        q = queues[row['name']]
        left = row['qty']
        if row['market'] is None:
            batch = dict(row, left=left)
            receipts.append(batch)
            q.append(batch)
            continue
        while left:
            if not q:
                raise ValueError(f"{row['name']} · {row['day']} — не хватает {left} шт. для продажи")
            b = q[0]
            n = min(left, b['left'])
            db.execute('INSERT INTO allocation VALUES(?,?,?)', (row['id'], b['id'], n))
            parts[row['id']].append((b, n))
            b['left'] -= n
            left -= n
            if not b['left']:
                q.popleft()
    return receipts, parts


def totals(rows):
    return {k: sum(r[k] for r in rows) for k in FIELDS}


def report(db, start, end):
    batches, parts = fifo(db, end)
    sales = db.execute(REPORT, (start, end)).fetchall()
    groups = {}
    for key in ('name', 'market'):
        by = defaultdict(list)
        for r in sales:
            by[r[key]].append(r)
        groups[key] = [(name, totals(rows), rows) for name, rows in by.items()]
    return dict(sales=sales, parts=parts, groups=groups, t=totals(sales),
                purchases=[b for b in batches if b['day'] >= start],
                stock=[b for b in batches if b['left']],
                balance=sum(b['price']*b['left'] for b in batches))


def valid_day(s):
    if not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', s):
        raise ValueError('Проверьте дату')
    try:
        return date.fromisoformat(s).isoformat()
    except ValueError:
        raise ValueError('Проверьте дату') from None


def cents(value):
    value = value.replace(',', '.')
    if not re.fullmatch(r'[0-9]{1,7}(?:\.[0-9]{1,2})?', value):
        raise ValueError('Сумма от 0 до 9 999 999,99 ₽ с точностью до копейки')
    rub, _, kop = value.partition('.')
    return int(rub)*100 + int(kop.ljust(2,'0'))


class Duplicate(ValueError):
    pass


def product_key(name):
    # Catch common visual collisions between Russian and Latin letters.
    return unicodedata.normalize('NFKC',name).casefold().translate(
        str.maketrans('aceopxykmtbh','асеорхуктмвн'))


def series(sales, start, end):
    first = date.fromisoformat(start)
    days = (date.fromisoformat(end)-first).days + 1
    step = (days + 13)//14
    result = []
    for i in range(0, days, step):
        a = first + timedelta(days=i)
        b = first + timedelta(days=min(days-1,i+step-1))
        result.append(dict(start=a.isoformat(),end=b.isoformat(),revenue=0,profit=0))
    for r in sales:
        point = result[(date.fromisoformat(r['day'])-first).days//step]
        for field in ('profit','revenue'):
            point[field] += r[field]
    return result


def insert(db, f):
    day = valid_day(f.get('day',''))
    market = f.get('market','')
    if market not in ('Ozon','WB',''):
        raise ValueError('Выберите площадку')
    creating = f.get('create') == '1'
    name = ' '.join(f.get('new_name','').split()) if creating else f.get('name','').strip()
    if not 1 <= len(name) <= 60 or not re.fullmatch('[1-9][0-9]{0,5}', f.get('qty','')):
        raise ValueError('Проверьте товар и количество')
    price = cents(f.get('price',''))
    if not price:
        raise ValueError('Цена должна быть положительной')
    costs = [cents(f.get(k,'') or '0') if market else 0 for k in ('fee','shipping','ads')]
    db.execute('BEGIN IMMEDIATE')
    if creating:
        if market:
            raise ValueError('Создайте товар при поступлении')
        for product in db.execute('SELECT name FROM product'):
            if product_key(product['name']) == product_key(name):
                raise ValueError(f"Похожее название уже есть — {product['name']}. Выберите товар из списка.")
        db.execute('INSERT INTO product(name) VALUES(?)', (name,))
    elif not db.execute('SELECT 1 FROM product WHERE name=?',(name,)).fetchone():
        raise ValueError('Выберите товар из списка')
    match = db.execute('''SELECT max(m.id) FROM movement m JOIN product p ON p.id=m.product_id
                          WHERE p.name=? AND day=? AND market IS ? AND qty=? AND price=?
                          AND fee=? AND shipping=? AND ads=?''',
                       (name,day,market or None,int(f['qty']),price,*costs)).fetchone()[0]
    if match and f.get('confirm_id') != str(match):
        raise Duplicate(match)
    db.execute("""INSERT INTO movement(day,product_id,market,qty,price,fee,shipping,ads)
                  SELECT ?,id,?,?,?,?,?,? FROM product WHERE name=?""",
               (day,market or None,int(f['qty']),price,*costs,name))
    fifo(db, '9999-12-31')  # check future sales too
    db.commit()


@app.template_filter()
def rub(n):
    s = f'{abs(n)//100:,}'.replace(',', ' ')
    if n % 100:
        s += f',{abs(n)%100:02}'
    return ('−' if n < 0 else '') + s + ' ₽'


@app.route('/', methods=['GET','POST'])
def index():
    with closing(connect()) as db:
        error = ''
        if request.method == 'POST':
            try:
                insert(db, request.form)
                return redirect(url_for('index', saved=1), code=303)
            except Duplicate as duplicate:
                db.rollback()
                return {'duplicate': duplicate.args[0]}, 409
            except ValueError as exc:
                db.rollback()
                error = str(exc)
        db.execute('BEGIN')
        lo, hi = db.execute('SELECT min(day),max(day) FROM movement').fetchone()
        try:
            start = valid_day(request.args.get('start') or lo)
            end = valid_day(request.args.get('end') or hi)
            if start > end:
                raise ValueError('Начало периода позже окончания')
        except ValueError as exc:
            start, end, error = lo, hi, str(exc)
        view = report(db,start,end)
        return render_template('index.html', **view, trend=series(view['sales'],start,end), start=start,end=end,
                               names=db.execute('SELECT name FROM product ORDER BY name'),
                               error=error, hi=hi), 422 if error else 200


if __name__ == '__main__':
    app.run(host='127.0.0.1',port=int(os.getenv('EXPIM_PORT','5050')))


