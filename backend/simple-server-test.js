const WebSocket = require('ws');

/**
 * 🌐 실제 서버 성능 테스트 (포트 8083)
 */
class SimpleServerTest {
    constructor() {
        this.serverUrl = 'ws://i13a403.p.ssafy.io:8083';
        this.metrics = {
            successfulConnections: 0,
            failedConnections: 0,
            messagesSent: 0,
            messagesReceived: 0,
            connectionTimes: [],
            errors: []
        };
        this.networkLatency = [];
        this.isRunning = false;
    }

    async createConnection(connectionId, delay = 0) {
        const networkStart = performance.now();

        if (delay > 0) {
            await this.sleep(delay);
        }

        return new Promise((resolve, reject) => {
            try {
                const connectionStart = performance.now();
                const isWatchChat = connectionId % 3 !== 0;
                const timestamp = Date.now();
                
                const testUrl = isWatchChat
                    ? `${this.serverUrl}/ws/watch-chat?sessionToken=test-simple-watch-${connectionId}-${timestamp}&gameId=${Math.floor(Math.random() * 3) + 1}&teamId=${Math.floor(Math.random() * 4) + 1}`
                    : `${this.serverUrl}/ws/match-chat?sessionToken=test-simple-match-${connectionId}-${timestamp}&matchId=match_${Math.floor(Math.random() * 5) + 1}`;

                console.log(`🌐 [${connectionId}] ${isWatchChat ? '직관' : '매칭'} 채팅 → 실제 서버 연결 시도`);

                const ws = new WebSocket(testUrl);
                let messageCount = 0;
                let messageInterval;
                let isConnected = false;

                const connectionTimeout = setTimeout(() => {
                    if (!isConnected) {
                        ws.close();
                        reject(new Error('Connection timeout'));
                    }
                }, 10000);

                ws.on('open', () => {
                    clearTimeout(connectionTimeout);
                    isConnected = true;

                    const connectionTime = performance.now() - connectionStart;
                    const networkLatency = performance.now() - networkStart;

                    this.metrics.connectionTimes.push(connectionTime);
                    this.networkLatency.push(networkLatency);
                    this.metrics.successfulConnections++;

                    console.log(`✅ [${connectionId}] 연결 성공 (${connectionTime.toFixed(2)}ms, 네트워크: ${networkLatency.toFixed(2)}ms)`);

                    messageInterval = setInterval(() => {
                        if (!this.isRunning || ws.readyState !== WebSocket.OPEN) {
                            clearInterval(messageInterval);
                            return;
                        }

                        const messages = isWatchChat
                            ? ['⚽ 골!', '🔥 화이팅!', '좋아요!', '멋져요!', 'GG!']
                            : ['안녕하세요', '반갑습니다', '좋은 게임!', '화이팅!', 'ㅋㅋㅋ'];

                        const message = `${messages[Math.floor(Math.random() * messages.length)]} #${messageCount++} @${Date.now()}`;

                        try {
                            ws.send(message);
                            this.metrics.messagesSent++;
                        } catch (sendError) {
                            console.error(`❌ [${connectionId}] 메시지 전송 실패:`, sendError.message);
                        }

                    }, 2000 + Math.random() * 1000);

                    resolve({ ws, connectionId, messageInterval, isWatchChat });
                });

                ws.on('message', (data) => {
                    this.metrics.messagesReceived++;
                    
                    if (Math.random() < 0.05) {
                        console.log(`📥 [${connectionId}] 메시지 수신: ${data.toString().substring(0, 30)}...`);
                    }
                });

                ws.on('error', (error) => {
                    clearTimeout(connectionTimeout);
                    console.error(`❌ [${connectionId}] 연결 오류:`, error.message);

                    this.metrics.errors.push({
                        connectionId,
                        error: error.message,
                        timestamp: Date.now(),
                        type: isWatchChat ? 'watch' : 'match'
                    });
                    this.metrics.failedConnections++;
                    if (messageInterval) clearInterval(messageInterval);
                    reject(error);
                });

                ws.on('close', (code, reason) => {
                    clearTimeout(connectionTimeout);
                    if (messageInterval) clearInterval(messageInterval);
                    console.log(`🔌 [${connectionId}] 연결 종료: ${code}`);
                });

            } catch (error) {
                console.error(`❌ [${connectionId}] 연결 생성 실패:`, error.message);
                this.metrics.failedConnections++;
                reject(error);
            }
        });
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async runTest(totalConnections = 50, testDuration = 30000) {
        console.log('🚀 ==========================================');
        console.log('    실제 서버 채팅 성능 테스트 시작');
        console.log('🚀 ==========================================');
        console.log(`🎯 Target: ${this.serverUrl}`);
        console.log(`📊 연결 수: ${totalConnections}개`);
        console.log(`⏱️  테스트 시간: ${testDuration/1000}초\n`);

        this.isRunning = true;
        const testStart = performance.now();
        const connections = [];

        try {
            // 점진적 연결 생성 (서버 부하 분산)
            for (let i = 0; i < totalConnections; i++) {
                try {
                    const connection = await this.createConnection(i, i * 100); // 100ms 간격
                    connections.push(connection);
                } catch (error) {
                    console.error(`연결 ${i} 생성 실패:`, error.message);
                }

                // 10개마다 잠시 대기
                if ((i + 1) % 10 === 0) {
                    console.log(`📊 ${i + 1}개 연결 생성 완료, 잠시 대기...`);
                    await this.sleep(1000);
                }
            }

            console.log(`\n✅ 총 ${connections.length}개 연결 생성 완료!`);
            console.log(`⏳ ${testDuration/1000}초간 테스트 진행...`);

            // 테스트 지속 시간 대기
            await this.sleep(testDuration);

        } finally {
            this.isRunning = false;

            // 모든 연결 정리
            console.log('\n🧹 연결 정리 중...');
            connections.forEach(conn => {
                if (conn.messageInterval) clearInterval(conn.messageInterval);
                if (conn.ws && conn.ws.readyState === WebSocket.OPEN) {
                    conn.ws.close();
                }
            });

            await this.sleep(2000);

            const testEnd = performance.now();
            const totalTestTime = testEnd - testStart;

            this.printResults(totalTestTime);
        }
    }

    printResults(totalTestTime) {
        console.log('\n📊 ==========================================');
        console.log('    테스트 결과');
        console.log('📊 ==========================================');

        const testTimeSeconds = totalTestTime / 1000;
        
        console.log(`⏱️  총 테스트 시간: ${testTimeSeconds.toFixed(2)}초`);
        console.log(`✅ 성공한 연결: ${this.metrics.successfulConnections}개`);
        console.log(`❌ 실패한 연결: ${this.metrics.failedConnections}개`);
        console.log(`📤 전송한 메시지: ${this.metrics.messagesSent}개`);
        console.log(`📥 수신한 메시지: ${this.metrics.messagesReceived}개`);

        if (this.metrics.connectionTimes.length > 0) {
            const avgConnectionTime = this.metrics.connectionTimes.reduce((a, b) => a + b, 0) / this.metrics.connectionTimes.length;
            const maxConnectionTime = Math.max(...this.metrics.connectionTimes);
            const minConnectionTime = Math.min(...this.metrics.connectionTimes);

            console.log(`🔗 평균 연결 시간: ${avgConnectionTime.toFixed(2)}ms`);
            console.log(`🚀 최소 연결 시간: ${minConnectionTime.toFixed(2)}ms`);
            console.log(`🐌 최대 연결 시간: ${maxConnectionTime.toFixed(2)}ms`);
        }

        if (this.networkLatency.length > 0) {
            const avgNetworkLatency = this.networkLatency.reduce((a, b) => a + b, 0) / this.networkLatency.length;
            const maxNetworkLatency = Math.max(...this.networkLatency);
            const minNetworkLatency = Math.min(...this.networkLatency);

            console.log(`🌐 평균 네트워크 지연: ${avgNetworkLatency.toFixed(2)}ms`);
            console.log(`🚀 최소 네트워크 지연: ${minNetworkLatency.toFixed(2)}ms`);
            console.log(`🐌 최대 네트워크 지연: ${maxNetworkLatency.toFixed(2)}ms`);
        }

        const successRate = this.metrics.successfulConnections / (this.metrics.successfulConnections + this.metrics.failedConnections) * 100;
        console.log(`📈 연결 성공률: ${successRate.toFixed(2)}%`);

        const messagesTps = this.metrics.messagesReceived / testTimeSeconds;
        console.log(`⚡ 메시지 처리량: ${messagesTps.toFixed(2)} TPS`);

        console.log('\n🎯 성능 분석:');
        if (successRate >= 95) {
            console.log('🏆 우수 - 안정적인 서버 성능');
        } else if (successRate >= 85) {
            console.log('👍 양호 - 일반적인 서비스 수준');
        } else {
            console.log('⚠️  개선 필요 - 서버 최적화 권장');
        }

        if (this.metrics.errors.length > 0) {
            console.log('\n❌ 오류 분석:');
            const errorTypes = {};
            this.metrics.errors.forEach(error => {
                errorTypes[error.error] = (errorTypes[error.error] || 0) + 1;
            });
            
            Object.entries(errorTypes).forEach(([errorType, count]) => {
                console.log(`   - ${errorType}: ${count}회`);
            });
        }

        console.log('📊 ==========================================\n');
    }
}

// 메인 실행
if (require.main === module) {
    const test = new SimpleServerTest();
    
    console.log('🌐 실제 서버 채팅 성능 테스트 시작!');
    console.log('📊 50개 연결로 30초간 테스트 진행');
    console.log('🎯 Target: i13a403.p.ssafy.io:8083');
    console.log('⚠️  실제 프로덕션 서버 테스트입니다.\n');

    test.runTest(50, 30000)
        .then(() => {
            console.log('🎉 테스트가 완료되었습니다!');
        })
        .catch((error) => {
            console.error('❌ 테스트 실행 중 오류 발생:', error.message);
        });
}

module.exports = SimpleServerTest;