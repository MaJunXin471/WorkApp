#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
局域网文件共享服务
功能：文件上传（按用户+时间分子目录）、下载、历史记录
启动：python Code/server.py
访问：http://<本机IP>:5000
"""

import os
import sqlite3
import zipfile
import io
import urllib.parse
from datetime import datetime
from flask import Flask, request, send_file, jsonify, send_from_directory

app = Flask(__name__, static_folder='static', static_url_path='')

# 强制 UTF-8 编码（解决 Windows 中文乱码）
@app.before_request
def force_utf8():
    request._charset = 'utf-8'

CODE_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(CODE_DIR)
UPLOAD_DIR = os.path.join(BASE_DIR, '上传文件')
SHARE_DIR = os.path.join(BASE_DIR, '共享文件')
DB_PATH = os.path.join(CODE_DIR, 'history.db')

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(SHARE_DIR, exist_ok=True)

# ── CORS ──
@app.after_request
def after_request(response):
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    return response


# ── 数据库 ──
def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    # 创建表（兼容旧表）
    c.execute('''
        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT,
            username TEXT,
            action TEXT,
            filename TEXT,
            file_size INTEGER,
            ip TEXT
        )
    ''')
    # 兼容旧表：如果缺少 username 字段则添加
    try:
        c.execute('SELECT username FROM history LIMIT 1')
    except sqlite3.OperationalError:
        c.execute('ALTER TABLE history ADD COLUMN username TEXT')
    conn.commit()
    conn.close()


def add_history(action, username, filename, file_size, ip):
    """每次操作（上传/下载）单独写入一条记录"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        'INSERT INTO history (timestamp, username, action, filename, file_size, ip) VALUES (?, ?, ?, ?, ?, ?)',
        (datetime.now().strftime('%Y-%m-%d %H:%M:%S'), username or '匿名', action, filename, file_size, ip)
    )
    conn.commit()
    conn.close()


def safe_decode(value):
    """修复 Windows 下 multipart form 中文编码问题"""
    if not value or isinstance(value, bytes):
        return value
    try:
        # Werkzeug 可能用 latin-1 解码了 UTF-8 字节，还原后重新解码
        return value.encode('latin-1').decode('utf-8')
    except (UnicodeEncodeError, UnicodeDecodeError):
        return value


def format_size(size):
    for unit in ['B', 'KB', 'MB', 'GB']:
        if size < 1024:
            return f"{size:.1f} {unit}"
        size /= 1024
    return f"{size:.1f} TB"


# ── 路由 ──
@app.route('/')
def index():
    return send_from_directory('static', 'index.html')


@app.route('/api/upload', methods=['POST', 'OPTIONS'])
def upload():
    if request.method == 'OPTIONS':
        return '', 204

    if 'files' not in request.files:
        return jsonify({'success': False, 'error': '未找到文件'}), 400

    username = safe_decode(request.form.get('username', '')).strip() or '匿名'
    now = datetime.now()
    folder_name = f"{username}_{now.strftime('%Y_%m_%d_%H%M%S')}"
    target_dir = os.path.join(UPLOAD_DIR, folder_name)
    os.makedirs(target_dir, exist_ok=True)

    files = request.files.getlist('files')
    results = []
    ip = request.remote_addr or 'unknown'

    for f in files:
        if f.filename == '':
            continue
        filepath = os.path.join(target_dir, f.filename)
        f.save(filepath)
        size = os.path.getsize(filepath)
        # 每条上传记录单独写入
        add_history('upload', username, f.filename, size, ip)
        results.append({
            'name': f.filename,
            'size': size,
            'size_str': format_size(size),
            'folder': folder_name
        })

    return jsonify({'success': True, 'files': results, 'folder': folder_name})


@app.route('/api/files', methods=['GET'])
def list_files():
    files = []
    if os.path.exists(SHARE_DIR):
        for name in os.listdir(SHARE_DIR):
            path = os.path.join(SHARE_DIR, name)
            if os.path.isfile(path):
                files.append({
                    'name': name,
                    'size': os.path.getsize(path),
                    'size_str': format_size(os.path.getsize(path)),
                    'mtime': datetime.fromtimestamp(os.path.getmtime(path)).strftime('%Y-%m-%d %H:%M:%S')
                })
    files.sort(key=lambda x: x['mtime'], reverse=True)
    return jsonify({'files': files})


@app.route('/api/download', methods=['POST', 'OPTIONS'])
def download():
    if request.method == 'OPTIONS':
        return '', 204

    data = request.get_json() or {}
    filenames = data.get('files', [])
    username = safe_decode(data.get('username', '')).strip() or '匿名'

    if not filenames:
        return jsonify({'success': False, 'error': '未选择文件'}), 400

    ip = request.remote_addr or 'unknown'

    # 单文件直接下载
    if len(filenames) == 1:
        filename = filenames[0]
        filepath = os.path.join(SHARE_DIR, filename)
        if not os.path.exists(filepath):
            return jsonify({'success': False, 'error': '文件不存在'}), 404
        add_history('download', username, filename, os.path.getsize(filepath), ip)
        return send_file(filepath, as_attachment=True, download_name=filename)

    # 多文件打包 ZIP — 每条下载记录单独写入
    memory_file = io.BytesIO()
    with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zf:
        for name in filenames:
            filepath = os.path.join(SHARE_DIR, name)
            if os.path.exists(filepath):
                zf.write(filepath, name)
                add_history('download', username, name, os.path.getsize(filepath), ip)

    memory_file.seek(0)
    return send_file(
        memory_file,
        mimetype='application/zip',
        as_attachment=True,
        download_name=f"downloads_{datetime.now().strftime('%Y%m%d_%H%M%S')}.zip"
    )


@app.route('/api/history', methods=['GET'])
def get_history():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('SELECT id, timestamp, username, action, filename, file_size, ip FROM history ORDER BY id DESC LIMIT 200')
    rows = c.fetchall()
    conn.close()

    items = []
    for r in rows:
        items.append({
            'id': r[0],
            'timestamp': r[1],
            'username': r[2] or '匿名',
            'action': r[3],
            'filename': r[4],
            'size': r[5],
            'size_str': format_size(r[5]),
            'ip': r[6]
        })
    return jsonify({'items': items})


@app.route('/api/history', methods=['DELETE', 'OPTIONS'])
def clear_history():
    if request.method == 'OPTIONS':
        return '', 204
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('DELETE FROM history')
    conn.commit()
    conn.close()
    return jsonify({'success': True})


if __name__ == '__main__':
    init_db()
    print("=" * 50)
    print("  文件共享服务已启动")
    print("  本机访问: http://localhost:5000")
    print("  局域网访问: http://<本机IP>:5000")
    print("=" * 50)
    app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)
