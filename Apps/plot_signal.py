from flask import Flask, render_template, send_file, request, session
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import io
import numpy as np
from flask_socketio import SocketIO

app = Flask(__name__)
socketio = SocketIO(app)

@app.route("/", methods=["GET", "POST"])
def home():
    return render_template('index.html')

@app.route('/plot.png/<string:frequency>/<string:t2star>/<string:flip>/<string:t1>')
def plot_png(frequency, t2star, flip, t1):
    fig = create_figure(frequency, t2star, flip, t1)
    output = io.BytesIO()
    fig.savefig(output, format='png')
    output.seek(0)
    return send_file(output, mimetype='image/png')

def create_figure(frequency, t2star, flip, t1):

    frequency = float(frequency)
    t2star = float(t2star)
    flip = float(flip)
    t1 = float(t1)

    t = np.linspace(0, 30e-3, 1000)
    print(f'Frequency: {frequency}, T2*: {t2star}')
    mx = np.sin(flip/180*np.pi)*np.sin(2.0*np.pi*frequency * t) * np.exp(-t/t2star)
    my = np.sin(flip/180*np.pi)*np.cos(2.0*np.pi*frequency * t) * np.exp(-t/t2star)
    mxy = np.abs(mx + 1j*my)

    mz_start = np.cos(flip/180*np.pi)
    mz = 1 - (1-mz_start) *np.exp(-t/t1)


    fig, ax = plt.subplots()
    ax.plot(t, mx, t, my)
    ax.plot(t, mxy, 'k--')
    ax.plot(t, mz, 'r--')
    ax.set_xlabel('Time (s)')
    ax.set_ylabel('Signal')
    ax.set_ylim(-1, 1)
    ax.set_xlim(0, 30e-3)
    ax.grid

    return fig


@socketio.on('update_frequency')
def update_frequency(data):
    frequency = data['frequency']
    t2star = data['t2star']
    t2 = data['t2']
    t1 = data['t1']
    flip = data['flip']
    
    frequency_name = f'Frequency: {float(frequency):.3f} Hz'
    t2star_name = f'T2*: {float(t2star):.3f} s'
    flip_name = f'Flip Angle: {float(flip):.3f} degrees'
    t1_name = f'T1: {float(t1):.3f} s'
    t2_name = f'T2: {float(t2):.3f} s'

    socketio.emit('plot_url', {'url': f'/plot.png/{frequency}/{t2star}/{flip}/{t1}'})
    socketio.emit('set_names', 
                  {'frequency_name': frequency_name, 
                   't2star_name': t2star_name,
                   'flip_name': flip_name,
                   't1_name': t1_name,
                   't2_name': t2_name})

if __name__ == '__main__':
    socketio.run(app, debug=False, port=4258)
