// TabStation.js
// “设站”面板

bld.component('tab-station', {
    props: {
        line: { type: Object, required: true },
        settings: { type: Object, required: true },
    },
    setup() {
        const map = VueReactivity.shallowRef(null);
        return { map };
    },
    mounted() {
        jscolor.presets.default = { format: 'hex', previewSize: 40 };

        this.fileInput = document.createElement('input');
        this.fileInput.setAttribute('type', 'file');
        this.fileInput.addEventListener('change', this.readFile);
        this.fileReader = new FileReader();
        this.fileReader.addEventListener('load', this.loadLineMap);

        document.getElementById('amap').onkeydown = this.hotKey;
        document.addEventListener('fullscreenchange', this.onFullscreenChange);
    },
    beforeUnmount() {
        if (this.animation && this.animation.timer) {
            cancelAnimationFrame(this.animation.timer);
            this.animation.timer = null;
        }
        this.animation && (this.animation.playing = false);
        if (this.recorder && this.recorder.state !== 'inactive') {
            try { this.recorder.stop(); } catch (e) {}
        }
        document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    },
    template:
    /* HTML */
    `
    <div class="container" id="tabStation">
        <div class="modal fade" id="modalImportantNotice" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1" aria-hidden="true">
            <div class="modal-dialog modal-dialog-scrollable">
                <div class="modal-content">
                    <div class="modal-header">
                        <h6 class="modal-title">如何设置高德地图 Key</h6>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body">
                        <ol class="mb-0">
                            <li>访问 <a href="https://console.amap.com/" target="_blank" rel="noopener">高德开放平台控制台</a>，注册 / 登录开发者账号。</li>
                            <li>创建应用 → 添加 Key → 服务平台选「Web 端 (JS API)」。</li>
                            <li>记录生成的 <b>Key</b> 和 <b>安全密钥 (securityJsCode)</b>。</li>
                            <li>回到本工具，进入「设置」→「通用设置」，找到「自定义高德 Key」相关项，填入 Key 和安全密钥（空格分隔）。</li>
                            <li>刷新页面使配置生效。</li>
                        </ol>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-primary" data-bs-dismiss="modal">知道了</button>
                    </div>
                </div>
            </div>
        </div>

        <div class="modal fade" id="modalMapSettings" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1" aria-hidden="true">
            <div class="modal-dialog modal-dialog-scrollable">
                <div class="modal-content">
                    <div class="modal-header">
                        <h6 class="modal-title">地图设置</h6>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body form-control" style="border: 0px;">
                        <div class="mb-3" v-for="(item, index) in settings.map">
                            <label class="form-label" v-text="item.name"></label>
                            <select class="form-select" v-model="item.current">
                                <option v-for="(option, index) in item.options" :value="option.value" v-text="option.name"></option>
                            </select>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" style="float:left" @click="$emit('toggletab', {'tab': 'settings'});" data-bs-dismiss="modal">更多设置</button>
                        <button type="button" class="btn btn-outline-primary" data-bs-dismiss="modal" @click="$emit('confirm', {'title':'复原地图设置', 'content': '确认复原地图设置吗？', 'execute': resetSettings})">复原</button>
                        <button type="button" class="btn btn-primary" data-bs-dismiss="modal">确定</button>
                    </div>
                </div>
            </div>
        </div>
        <div class="modal fade" id="modalLineMap" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1" aria-hidden="true">
            <div class="modal-dialog modal-dialog-scrollable">
                <div class="modal-content">
                    <div class="modal-header">
                        <h6 class="modal-title">线网</h6>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body form-control" style="border: 0px; padding: 0px; overflow-y:auto; overflow-x:hidden;">
                        <div class="list-group list-group-flush">
                            <li v-if="!mapItems.lineMap.length" class="list-group-item list-group-item-action">点击“添加当前线路”即可将当前线路添加至线网中</li>
                            <li v-for="(lineMapLine, index) in mapItems.lineMap" class="list-group-item list-group-item-action d-flex align-content-center justify-content-between">
                                <span class="align-self-center">{{ lineMapLine.data.lineFile.lineName?lineMapLine.data.lineFile.lineName:'未命名线路' }}</span>
                                <div class="btn-group btn-group-sm pull-right" role="group">
                                    <button type="button" class="btn btn-outline-primary" @click="editLineOfLineMap(index)" data-bs-dismiss="modal">编辑</button>
                                    <button type="button" class="btn btn-outline-primary" :class="{ active: lineMapLine.config.showStations, disabled: (!lineMapLine.figure.stationsUp) && (!lineMapLine.figure.stationsDown) }" @click="setShowStationsOfLineMap(index)">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-record-circle" viewBox="0 0 16 16">
                                            <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/>
                                            <path d="M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>
                                        </svg>
                                    </button>
                                    <button type="button" class="btn btn-outline-primary" :class="{ active: lineMapLine.config.showLineUp, disabled: !lineMapLine.figure.polylineUp }" @click="setShowLineOfLineMap(index, 'up')">{{ settings.general.mainDirection.current!="1"?"上行":"下行" }}</button>
                                    <button type="button" class="btn btn-outline-primary" :class="{ active: lineMapLine.config.showLineDown, disabled: (!lineMapLine.figure.polylineDown) || (lineMapLine.data.lineFile.lineType % 2) != 1 }" @click="setShowLineOfLineMap(index, 'down')">{{ settings.general.mainDirection.current!="1"?"下行":"上行" }}</button>
                                    <button type="button" class="btn btn-outline-danger" title="从线网中删除线路" @click="removeLineFromLineMap(index)">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-trash" viewBox="0 0 16 16">
                                            <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z"/>
                                            <path fill-rule="evenodd" d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z"/>
                                        </svg>
                                    </button>
                                </div>
                            </li>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <div class="btn-group" role="group" style="float:left">
                            <button type="button" class="btn btn-outline-primary" title="读取线网" @click="getFile()">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-cloud-upload" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M4.406 1.342A5.53 5.53 0 0 1 8 0c2.69 0 4.923 2 5.166 4.579C14.758 4.804 16 6.137 16 7.773 16 9.569 14.502 11 12.687 11H10a.5.5 0 0 1 0-1h2.688C13.979 10 15 8.988 15 7.773c0-1.216-1.02-2.228-2.313-2.228h-.5v-.5C12.188 2.825 10.328 1 8 1a4.53 4.53 0 0 0-2.941 1.1c-.757.652-1.153 1.438-1.153 2.055v.448l-.445.049C2.064 4.805 1 5.952 1 7.318 1 8.785 2.23 10 3.781 10H6a.5.5 0 0 1 0 1H3.781C1.708 11 0 9.366 0 7.318c0-1.763 1.266-3.223 2.942-3.593.143-.863.698-1.723 1.464-2.383z"/>
                                    <path fill-rule="evenodd" d="M7.646 4.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1-.708.708L8.5 5.707V14.5a.5.5 0 0 1-1 0V5.707L5.354 7.854a.5.5 0 1 1-.708-.708l3-3z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" title="保存线网" @click="downloadLineMap()">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-file-earmark-arrow-down" viewBox="0 0 16 16">
                                    <path d="M8.5 6.5a.5.5 0 0 0-1 0v3.793L6.354 9.146a.5.5 0 1 0-.708.708l2 2a.5.5 0 0 0 .708 0l2-2a.5.5 0 0 0-.708-.708L8.5 10.293V6.5z"/>
                                    <path d="M14 14V4.5L9.5 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2zM9.5 3A1.5 1.5 0 0 0 11 4.5h2V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h5.5v2z"/>
                                </svg>
                            </button>
                        </div>
                        <div class="btn-group" role="group">
                            <button type="button" class="btn btn-outline-primary" @click="appendLineToLineMap()">添加当前线路</button>
                        </div>
                        <div class="btn-group" role="group">
                            <button type="button" class="btn btn-primary" data-bs-dismiss="modal">确定</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div class="alert alert-primary alert-dismissible d-flex align-items-center" role="alert" v-if="!chrome">
            <svg class="bi flex-shrink-0 me-2" width="24" height="24" role="img" aria-label="Warning:"><use xlink:href="#info-fill" /></svg>
            <div><span>为保证各项功能正常运行，建议使用 <a href="https://google.cn/chrome/" class="alert-link" target="_blank">Chrome</a> 浏览器。</span></div>
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        </div>
        <h1><span class="fw-normal display-5">{{ title }}</span><span class="fw-normal display-7">{{ subtitle }}</span></h1>
        <div class="row justify-content-between">
            <div class="col-12 col-md-3 mb-3 p-md-3">
                <div class="card TabStationCard1">
                    <div class="card-header">基本信息</div>
                    <div class="card-body" style="overflow-y:auto; overflow-x:hidden;">
                        <div class="mb-3">
                            <label class="form-label" for="lineName">线路名称</label>
                            <input type="text" class="form-control" id="lineName" autocomplete="off" placeholder="未命名线路" v-model.trim="line.lineName"/>
                        </div>
                        <div class="mb-3">
                            <label class="form-label" for="lineType">线路类型</label>
                            <select class="form-select" id="lineType" v-model.number="line.lineType" @change="checkDirection()">
                                <option selected value="1">双向线路</option>
                                <option value="2">单向线路</option>
                                <option value="3">双向环线</option>
                                <option value="4">单向环线</option>
                            </select>
                        </div>
                        <div class="mb-3">
                            <label class="form-label" for="company">运营公司</label>
                            <input type="text" class="form-control" id="company" autocomplete="off" placeholder="填写运营公司名称" v-model.trim="line.company" />
                        </div>
                        <div class="mb-3">
                            <label class="form-label" for="city">所在地区</label>
                            <input type="text" class="form-control" id="city" autocomplete="off" placeholder="填写城市名称或地区行政代码" v-model.trim="cityName" @change="searchCity()" />
                        </div>
                        <div class="mb-3">
                            <label class="form-label" for="infoUp">{{ isBilateral?(settings.general.mainDirection.current!="1"?"上行信息":"下行信息"):"线路信息" }}</label>
                            <input type="text" class="form-control" id="infoUp" placeholder="0站 / 0.0km" v-model.trim="infoUp" disabled readonly />
                        </div>
                        <div class="mb-3" v-if="isBilateral">
                            <label class="form-label" for="infoDown">{{ settings.general.mainDirection.current!="1"?"下行信息":"上行信息" }}</label>
                            <input type="text" class="form-control" id="infoDown" placeholder="0站 / 0.0km" v-model.trim="infoDown" disabled readonly />
                        </div>
                        <div class="mb-3" title="注：为节约性能，打开“票价”面板后本项才会刷新">
                            <label class="form-label" for="lineFare">线路票价</label>
                            <input type="text" class="form-control" id="lineFare" placeholder="在“票价”面板设置" v-model.trim="line.fare.desc" disabled readonly />
                        </div>
                        <div class="mb-3">
                            <label class="form-label" for="serviceTimeUp">{{ isBilateral?(settings.general.mainDirection.current!="1"?"上行时间":"下行时间"):"运营时间" }}</label>
                            <textarea class="form-control" id="serviceTimeUp" autocomplete="off" rows="1" placeholder="未知" v-model.trim="line.serviceTime.up" />
                        </div>
                        <div class="mb-3" v-if="isBilateral">
                            <label class="form-label" for="serviceTimeDown">{{ settings.general.mainDirection.current!="1"?"下行时间":"上行时间" }}</label>
                            <textarea class="form-control" id="serviceTimeDown" autocomplete="off" rows="1" placeholder="未知" v-model.trim="line.serviceTime.down" />
                        </div>
                        <div class="mb-3">
                        <label class="form-label" for="lineColor">线路颜色</label>
                            <input type="text" class="form-control" id="lineColor" autocomplete="off" v-model.trim="line.lineColor" data-jscolor="{}" @change="checkColor()" />
                        </div>
                        <div class="mb-3">
                            <label class="form-label">线路备注</label>
                            <textarea class="form-control" autocomplete="off" rows="1" v-model.trim="line.remark"></textarea>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-12 col-md-3 mb-3 p-md-3">
                <div class="card TabStationCard2">
                    <div class="card-header">{{ showStationsOnly?"线路站点":"线路节点" }}</div>
                    <div class="card-body" style="padding: 0px; overflow-y:auto; overflow-x:hidden;">
                        <div v-if="!showStationsOnly" class="list-group list-group-flush">
                            <a v-if="!nodes.length" href="javascript: void(0)" class="list-group-item list-group-item-action">使用添加节点工具在地图上单击即可添加</a>
                            <a v-for="(node, index) in nodes" class="list-group-item list-group-item-action" :class="{ active: selectedNode == index }" @click="selectNode(index, false)">
                                <svg v-if="node.type == 'station'" xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-record-circle" viewBox="0 0 16 16">
                                    <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/>
                                    <path d="M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>
                                </svg>
                                <svg v-if="node.type == 'waypoint'" xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-down" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M8 1a.5.5 0 0 1 .5.5v11.793l3.146-3.147a.5.5 0 0 1 .708.708l-4 4a.5.5 0 0 1-.708 0l-4-4a.5.5 0 0 1 .708-.708L7.5 13.293V1.5A.5.5 0 0 1 8 1z"/>
                                </svg>
                                <svg xmlns="http://www.w3.org/2000/svg" width="8" height="16" fill="currentColor"></svg>
                                <input v-if="renameEnabled && selectedNode == index" autocomplete="off" v-model.trim="node.name" type="text" class="h-100" style="border-style: none" @keypress="renameKeyPress()" />
                                <span v-else>{{ node.name }}</span>
                            </a>
                        </div>
                        <div v-if="showStationsOnly" class="list-group list-group-flush">
                            <a v-if="!nodes.length" href="javascript: void(0)" class="list-group-item list-group-item-action">使用添加节点工具在地图上单击即可添加</a>
                            <a v-for="station in stations" class="list-group-item list-group-item-action" :class="{ active: selectedNode == station.id }" @click="selectNode(station.id, false)">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-record-circle" viewBox="0 0 16 16">
                                    <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/>
                                    <path d="M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>
                                </svg>
                                <svg xmlns="http://www.w3.org/2000/svg" width="8" height="16" fill="currentColor"></svg>
                                <input v-if="renameEnabled && selectedNode == station.id" autocomplete="off" v-model.trim="station.name" type="text" class="h-100" style="border-style: none" @keypress="renameKeyPress()"/>
                                <span v-else>{{ station.name }}</span>
                            </a>
                        </div>
                        <div style="border-width: 1px 0 0 0; border-style: solid; border-color: rgba(0,0,0,.125);"></div>
                    </div>
                    <div class="card-footer">
                        <div class="btn-group btn-group-sm pull-right" role="group" style="float:left" :hidden="!isBilateral">
                            <button type="button" class="btn btn-outline-primary" :class="{ active: selectedDirection == 'up' }" @click="setDirection('up')">{{ settings.general.mainDirection.current!="1"?"上行":"下行" }}</button>
                            <button type="button" class="btn btn-outline-primary" :class="{ active: selectedDirection == 'down' }" @click="setDirection('down')">{{ settings.general.mainDirection.current!="1"?"下行":"上行" }}</button>
                            <button type="button" class="btn btn-outline-primary" title="反转上下行" @click="$emit('confirm', {'title':'反转上下行', 'content': '确认反转上下行吗？', 'execute': reverseDirection});">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-shuffle" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M0 3.5A.5.5 0 0 1 .5 3H1c2.202 0 3.827 1.24 4.874 2.418.49.552.865 1.102 1.126 1.532.26-.43.636-.98 1.126-1.532C9.173 4.24 10.798 3 13 3v1c-1.798 0-3.173 1.01-4.126 2.082A9.624 9.624 0 0 0 7.556 8a9.624 9.624 0 0 0 1.317 1.918C9.828 10.99 11.204 12 13 12v1c-2.202 0-3.827-1.24-4.874-2.418A10.595 10.595 0 0 1 7 9.05c-.26.43-.636.98-1.126 1.532C4.827 11.76 3.202 13 1 13H.5a.5.5 0 0 1 0-1H1c1.798 0 3.173-1.01 4.126-2.082A9.624 9.624 0 0 0 6.444 8a9.624 9.624 0 0 0-1.317-1.918C4.172 5.01 2.796 4 1 4H.5a.5.5 0 0 1-.5-.5z"/>
                                    <path d="M13 5.466V1.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384l-2.36 1.966a.25.25 0 0 1-.41-.192zm0 9v-3.932a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384l-2.36 1.966a.25.25 0 0 1-.41-.192z"/>
                                </svg>
                            </button>
                        </div>
                        <div class="btn-group btn-group-sm pull-right" role="group" style="float:right">
                            <button type="button" class="btn btn-outline-primary" :class="{ active: showStationsOnly }" title="只显示站点" @click="setShowStationsOnly(null)">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-record-circle" viewBox="0 0 16 16">
                                    <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/>
                                    <path d="M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" :class="{ active: renameEnabled }" title="重命名模式" @click="setRenameMode()">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-input-cursor-text" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M5 2a.5.5 0 0 1 .5-.5c.862 0 1.573.287 2.06.566.174.099.321.198.44.286.119-.088.266-.187.44-.286A4.165 4.165 0 0 1 10.5 1.5a.5.5 0 0 1 0 1c-.638 0-1.177.213-1.564.434a3.49 3.49 0 0 0-.436.294V7.5H9a.5.5 0 0 1 0 1h-.5v4.272c.1.08.248.187.436.294.387.221.926.434 1.564.434a.5.5 0 0 1 0 1 4.165 4.165 0 0 1-2.06-.566A4.561 4.561 0 0 1 8 13.65a4.561 4.561 0 0 1-.44.285 4.165 4.165 0 0 1-2.06.566.5.5 0 0 1 0-1c.638 0 1.177-.213 1.564-.434.188-.107.335-.214.436-.294V8.5H7a.5.5 0 0 1 0-1h.5V3.228a3.49 3.49 0 0 0-.436-.294A3.166 3.166 0 0 0 5.5 2.5.5.5 0 0 1 5 2z"/>
                                    <path d="M10 5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4v1h4a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-4v1zM6 5V4H2a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h4v-1H2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h4z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" title="更改当前节点类型 [Ctrl+/]" @click="changeNode()">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-repeat" viewBox="0 0 16 16">
                                    <path d="M11.534 7h3.932a.25.25 0 0 1 .192.41l-1.966 2.36a.25.25 0 0 1-.384 0l-1.966-2.36a.25.25 0 0 1 .192-.41zm-11 2h3.932a.25.25 0 0 0 .192-.41L2.692 6.23a.25.25 0 0 0-.384 0L.342 8.59A.25.25 0 0 0 .534 9z"/>
                                    <path fill-rule="evenodd" d="M8 3c-1.552 0-2.94.707-3.857 1.818a.5.5 0 1 1-.771-.636A6.002 6.002 0 0 1 13.917 7H12.9A5.002 5.002 0 0 0 8 3zM3.1 9a5.002 5.002 0 0 0 8.757 2.182.5.5 0 1 1 .771.636A6.002 6.002 0 0 1 2.083 9H3.1z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-danger" v-if="!showStationsOnly" title="删除当前节点 [Delete]" @click="deleteNode()">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-trash" viewBox="0 0 16 16">
                                    <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z"/>
                                    <path fill-rule="evenodd" d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-danger" v-if="showStationsOnly" title="删除当前站点 [Delete]" @click="deleteNodes()">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-trash" viewBox="0 0 16 16">
                                    <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z"/>
                                    <path fill-rule="evenodd" d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-12 col-md-6 mb-3 p-md-3">
                <div class="card TabStationCard3" id="mapPanel">
                    <div class="card-header d-flex justify-content-between align-items-center" style="cursor: pointer;" @click="loadMapLine(true, true);">
                        <span>线路走向</span>
                        <div class="d-flex align-items-center flex-wrap" style="gap: 6px;" @click.stop>
                            <div class="form-check mb-0 d-flex align-items-center" style="gap: 2px;">
                                <input class="form-check-input mt-0" type="checkbox" id="chkFollow" v-model="animation.follow" style="margin-right: 2px;">
                                <label class="form-check-label small" for="chkFollow" style="user-select: none; cursor: pointer;">跟随</label>
                            </div>
                            <div class="form-check mb-0 d-flex align-items-center" style="gap: 2px;">
                                <input class="form-check-input mt-0" type="checkbox" id="chkShowOpposite" :checked="settings.map.showOpposite.current != '0'" @change="toggleShowOpposite($event.target.checked)" style="margin-right: 2px;">
                                <label class="form-check-label small" for="chkShowOpposite" style="user-select: none; cursor: pointer;">反向</label>
                            </div>
                            <button type="button" class="btn btn-sm" :class="recording ? 'btn-danger' : 'btn-outline-primary'" @click="toggleRecording()" :title="recording ? '停止录制并保存' : '录制动画为视频'">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-record-circle" viewBox="0 0 16 16">
                                    <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/>
                                    <path d="M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-primary" @click="toggleAnimation()" :class="{ active: animation.playing }" :title="animation.playing ? '暂停线路动画' : '播放线路动画'">
                                <svg v-if="!animation.playing" xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-play-fill" viewBox="0 0 16 16">
                                    <path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"/>
                                </svg>
                                <svg v-else xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-pause-fill" viewBox="0 0 16 16">
                                    <path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-primary" @click="resetAnimation()" title="重置线路动画">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-counterclockwise" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M8 3a5 5 0 1 1-4.546 2.914.5.5 0 0 0-.908-.417A6 6 0 1 0 8 2z"/>
                                    <path d="M8 4.466V.534a.25.25 0 0 0-.41-.192L5.23 2.308a.25.25 0 0 0 0 .384l2.36 1.966A.25.25 0 0 0 8 4.466z"/>
                                </svg>
                            </button>
                            <div class="input-group input-group-sm" style="width: 110px;">
                                <input type="number" class="form-control" v-model.number="animation.speed" min="0.1" step="0.5" max="100" title="播放速度（公里/秒）" />
                                <span class="input-group-text">km/s</span>
                            </div>
                        </div>
                    </div>
                    <div class="card-body" id="amap">
                        <div class="text-center p-4">
                            <div class="text-muted mb-2">未设置 Key，无法使用地图功能</div>
                            <div class="mb-2">
                                <a href="#" @click.prevent="showKeySetupModal" class="text-primary" style="text-decoration: none;">如何设置 Key?</a>
                            </div>
                            <div class="text-muted">
                                如已设置，请
                                <a href="#" @click.prevent="refreshPage" class="text-primary" style="text-decoration: none;">刷新</a>
                            </div>
                        </div>
                    </div>
                    <div class="card-footer" id="mapPanelFooter">
                        <div class="btn-group btn-group-sm pull-right" role="group" style="float: left">
                            <button type="button" class="btn btn-outline-primary" :class="{ active: satelliteEnabled }" @click="setSatelliteLayer()" title="卫星图层">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 1024 1024" fill="currentColor">
                                    <path d="M702.171429 752.55873c27.631746 0 48.761905-21.130159 48.761904-47.136508 0-11.377778-4.87619-22.755556-11.377777-30.882539l39.009523-39.009524c19.504762-19.504762 19.504762-50.387302 0-68.266667l-206.425396-206.425397 92.647619-92.647619 94.273015 94.273016c19.504762 19.504762 50.387302 19.504762 68.266667 0l32.507937-32.507936c19.504762-19.504762 19.504762-50.387302 0-68.266667l-235.68254-235.68254c-19.504762-19.504762-50.387302-19.504762-68.266667 0l-32.507936 32.507937c-19.504762 19.504762-19.504762 50.387302 0 68.266666l94.273016 94.273016-92.647619 92.647619-206.425397-206.425397c-19.504762-19.504762-50.387302-19.504762-68.266667 0l-152.787301 152.787302c-19.504762 19.504762-19.504762 50.387302 0 68.266667l206.425396 206.425397-92.647619 92.647619-94.273016-94.273016c-19.504762-19.504762-50.387302-19.504762-68.266666 0l-32.507937 32.507936c-19.504762 19.504762-19.504762 50.387302 0 68.266667l235.68254 235.68254c19.504762 19.504762 50.387302 19.504762 68.266667 0l32.507936-32.507937c19.504762-19.504762 19.504762-50.387302 0-68.266667l-94.273016-94.273015 92.647619-92.64762 206.425397 206.425397c19.504762 19.504762 50.387302 19.504762 68.266667 0l45.511111-45.511111c8.126984 6.501587 19.504762 9.752381 30.88254 9.752381z" p-id="7032"></path><path d="M897.219048 658.285714h-71.517461c0 43.885714-17.879365 86.146032-50.387301 117.028572-32.507937 30.88254-76.393651 48.761905-123.530159 48.761904v68.266667c136.533333 0 245.434921-105.650794 245.434921-234.057143z" p-id="7033"></path><path d="M952.48254 658.285714c0 157.663492-134.907937 286.069841-299.073016 286.069842v68.266666c204.8 0 370.590476-159.288889 370.590476-352.711111h-71.51746z"></path>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" :class="{ active: mapEnabled }" @click="setMapLayer()" title="地图图层">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-map" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M15.817.113A.5.5 0 0 1 16 .5v14a.5.5 0 0 1-.402.49l-5 1a.502.502 0 0 1-.196 0L5.5 15.01l-4.902.98A.5.5 0 0 1 0 15.5v-14a.5.5 0 0 1 .402-.49l5-1a.5.5 0 0 1 .196 0L10.5.99l4.902-.98a.5.5 0 0 1 .415.103zM10 1.91l-4-.8v12.98l4 .8V1.91zm1 12.98 4-.8V1.11l-4 .8v12.98zm-6-.8V1.11l-4 .8v12.98l4-.8z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" @click="elementFullScreen('mapPanel')" title="面板全屏">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-window-fullscreen" viewBox="0 0 16 16">
                                    <path d="M3 3.5a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0Zm1.5 0a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0Zm1 .5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1Z"/>
                                    <path d="M.5 1a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h15a.5.5 0 0 0 .5-.5v-13a.5.5 0 0 0-.5-.5H.5ZM1 5V2h14v3H1Zm0 1h14v8H1V6Z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" @click="setMapTool('watch');elementFullScreen('amap')" title="地图全屏">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrows-fullscreen" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M5.828 10.172a.5.5 0 0 0-.707 0l-4.096 4.096V11.5a.5.5 0 0 0-1 0v3.975a.5.5 0 0 0 .5.5H4.5a.5.5 0 0 0 0-1H1.732l4.096-4.096a.5.5 0 0 0 0-.707zm4.344 0a.5.5 0 0 1 .707 0l4.096 4.096V11.5a.5.5 0 1 1 1 0v3.975a.5.5 0 0 1-.5.5H11.5a.5.5 0 0 1 0-1h2.768l-4.096-4.096a.5.5 0 0 1 0-.707zm0-4.344a.5.5 0 0 0 .707 0l4.096-4.096V4.5a.5.5 0 1 0 1 0V.525a.5.5 0 0 0-.5-.5H11.5a.5.5 0 0 0 0 1h2.768l-4.096 4.096a.5.5 0 0 0 0 .707zm-4.344 0a.5.5 0 0 1-.707 0L1.025 1.732V4.5a.5.5 0 0 1-1 0V.525a.5.5 0 0 1 .5-.5H4.5a.5.5 0 0 1 0 1H1.732l4.096 4.096a.5.5 0 0 1 0 .707z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" @click="showMapSettings()" title="地图设置">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-gear-wide-connected" viewBox="0 0 16 16">
                                    <path d="M7.068.727c.243-.97 1.62-.97 1.864 0l.071.286a.96.96 0 0 0 1.622.434l.205-.211c.695-.719 1.888-.03 1.613.931l-.08.284a.96.96 0 0 0 1.187 1.187l.283-.081c.96-.275 1.65.918.931 1.613l-.211.205a.96.96 0 0 0 .434 1.622l.286.071c.97.243.97 1.62 0 1.864l-.286.071a.96.96 0 0 0-.434 1.622l.211.205c.719.695.03 1.888-.931 1.613l-.284-.08a.96.96 0 0 0-1.187 1.187l.081.283c.275.96-.918 1.65-1.613.931l-.205-.211a.96.96 0 0 0-1.622.434l-.071.286c-.243.97-1.62.97-1.864 0l-.071-.286a.96.96 0 0 0-1.622-.434l-.205.211c-.695.719-1.888.03-1.613-.931l.08-.284a.96.96 0 0 0-1.186-1.187l-.284.081c-.96.275-1.65-.918-.931-1.613l.211-.205a.96.96 0 0 0-.434-1.622l-.286-.071c-.97-.243-.97-1.62 0-1.864l.286-.071a.96.96 0 0 0 .434-1.622l-.211-.205c-.719-.695-.03-1.888.931-1.613l.284.08a.96.96 0 0 0 1.187-1.186l-.081-.284c-.275-.96.918-1.65 1.613-.931l.205.211a.96.96 0 0 0 1.622-.434l.071-.286zM12.973 8.5H8.25l-2.834 3.779A4.998 4.998 0 0 0 12.973 8.5zm0-1a4.998 4.998 0 0 0-7.557-3.779l2.834 3.78h4.723zM5.048 3.967c-.03.021-.058.043-.087.065l.087-.065zm-.431.355A4.984 4.984 0 0 0 3.002 8c0 1.455.622 2.765 1.615 3.678L7.375 8 4.617 4.322zm.344 7.646.087.065-.087-.065z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" :class="{ active: mapItems.lineMap.length }" @click="showLineMap()" title="线网">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 1024 1024" fill="currentColor">
                                    <path d="M372.350001 0v279.259092h240.629159A139.984074 139.984074 0 0 1 698.147729 194.090523V0h93.090909v194.13143a139.970438 139.970438 0 0 1 85.168569 85.182204h147.53825v93.090909H876.3663a140.065888 140.065888 0 0 1-85.086755 85.127662v54.542791A232.720455 232.720455 0 0 1 568.6086 744.509102l-10.104053 0.231806H457.477662a139.99771 139.99771 0 0 1-85.086754 85.127662v194.13143h-93.131816V829.86857a139.970438 139.970438 0 0 1-85.127662-85.182204H0v-93.077274h194.090523a140.011345 140.011345 0 0 1 85.168569-85.182204V372.350001H0V279.259092h279.259092V0z m-46.552273 651.609092A46.538637 46.538637 0 1 0 372.336365 698.147729a46.525001 46.525001 0 0 0-46.538637-46.538637z m287.222339-279.259091h-240.670066v194.13143a139.984074 139.984074 0 0 1 85.168568 85.168568h100.999614a139.643181 139.643181 0 0 0 139.397739-131.448127l0.231807-8.181418v-54.501885a140.024981 140.024981 0 0 1-85.127662-85.168568z m131.666299-93.090909a46.552272 46.552272 0 1 0 46.538636 46.538636 46.552272 46.552272 0 0 0-46.538636-46.538636z"></path>
                                </svg>
                            </button>
                        </div>
                        <div class="btn-group btn-group-sm pull-right" role="group" style="float: right">
                            <button type="button" class="btn btn-outline-primary" :class="{ active: selectedMapTool == 'watch' }" @click="setMapTool('watch')" title="看图模式 [1]">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-hand-index" viewBox="0 0 16 16">
                                    <path d="M6.75 1a.75.75 0 0 1 .75.75V8a.5.5 0 0 0 1 0V5.467l.086-.004c.317-.012.637-.008.816.027.134.027.294.096.448.182.077.042.15.147.15.314V8a.5.5 0 1 0 1 0V6.435a4.9 4.9 0 0 1 .106-.01c.316-.024.584-.01.708.04.118.046.3.207.486.43.081.096.15.19.2.259V8.5a.5.5 0 0 0 1 0v-1h.342a1 1 0 0 1 .995 1.1l-.271 2.715a2.5 2.5 0 0 1-.317.991l-1.395 2.442a.5.5 0 0 1-.434.252H6.035a.5.5 0 0 1-.416-.223l-1.433-2.15a1.5 1.5 0 0 1-.243-.666l-.345-3.105a.5.5 0 0 1 .399-.546L5 8.11V9a.5.5 0 0 0 1 0V1.75A.75.75 0 0 1 6.75 1zM8.5 4.466V1.75a1.75 1.75 0 1 0-3.5 0v5.34l-1.2.24a1.5 1.5 0 0 0-1.196 1.636l.345 3.106a2.5 2.5 0 0 0 .405 1.11l1.433 2.15A1.5 1.5 0 0 0 6.035 16h6.385a1.5 1.5 0 0 0 1.302-.756l1.395-2.441a3.5 3.5 0 0 0 .444-1.389l.271-2.715a2 2 0 0 0-1.99-2.199h-.581a5.114 5.114 0 0 0-.195-.248c-.191-.229-.51-.568-.88-.716-.364-.146-.846-.132-1.158-.108l-.132.012a1.26 1.26 0 0 0-.56-.642 2.632 2.632 0 0 0-.738-.288c-.31-.062-.739-.058-1.05-.046l-.048.002zm2.094 2.025z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" :class="{ active: selectedMapTool == 'newStationSmart' }" @click="setMapTool('newStationSmart')" title="智能设站模式 [2]">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-down-circle" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M1 8a7 7 0 1 0 14 0A7 7 0 0 0 1 8zm15 0A8 8 0 1 1 0 8a8 8 0 0 1 16 0zM8.5 4.5a.5.5 0 0 0-1 0v5.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V4.5z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" :class="{ active: selectedMapTool == 'newStation' }" @click="setMapTool('newStation')" title="新建站点模式 [3]">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-plus-circle" viewBox="0 0 16 16">
                                    <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/>
                                    <path d="M8 4a.5.5 0 0 1 .5.5v3h3a.5.5 0 0 1 0 1h-3v3a.5.5 0 0 1-1 0v-3h-3a.5.5 0 0 1 0-1h3v-3A.5.5 0 0 1 8 4z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" :class="{ active: selectedMapTool == 'newWaypoint' }" @click="setMapTool('newWaypoint')" title="新建途经点模式 [4]">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-plus-lg" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M8 2a.5.5 0 0 1 .5.5v5h5a.5.5 0 0 1 0 1h-5v5a.5.5 0 0 1-1 0v-5h-5a.5.5 0 0 1 0-1h5v-5A.5.5 0 0 1 8 2Z"/>
                                </svg>
                            </button>
                        </div>
                        <div class="btn-group btn-group-sm pull-right me-2" role="group" style="float: right">
                            <button type="button" class="btn btn-outline-primary" :class="{ active: selectedMapMode == 'before' }" @click="setMapMode('before')" title="在当前节点前操作">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-bar-up" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M8 10a.5.5 0 0 0 .5-.5V3.707l2.146 2.147a.5.5 0 0 0 .708-.708l-3-3a.5.5 0 0 0-.708 0l-3 3a.5.5 0 1 0 .708.708L7.5 3.707V9.5a.5.5 0 0 0 .5.5zm-7 2.5a.5.5 0 0 1 .5-.5h13a.5.5 0 0 1 0 1h-13a.5.5 0 0 1-.5-.5z"/>
                                </svg>
                            </button>
                            <button type="button" class="btn btn-outline-primary" :class="{ active: selectedMapMode == 'after' }" @click="setMapMode('after')" title="在当前节点后操作">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-bar-down" viewBox="0 0 16 16">
                                    <path fill-rule="evenodd" d="M1 3.5a.5.5 0 0 1 .5-.5h13a.5.5 0 0 1 0 1h-13a.5.5 0 0 1-.5-.5zM8 6a.5.5 0 0 1 .5.5v5.793l2.146-2.147a.5.5 0 0 1 .708.708l-3 3a.5.5 0 0 1-.708 0l-3-3a.5.5 0 0 1 .708-.708L7.5 12.293V6.5A.5.5 0 0 1 8 6z"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    `,
    data() {
        return {
            cityName: '',
            selectedDirection: 'up',
            selectedNode: 0,
            originSelectedNode: 0,
            selectedMapTool: 'watch',
            selectedMapMode: 'after',
            showStationsOnly: true,
            lastSelectedWayPoint: null,
            renameEnabled: false,
            satelliteEnabled: false,
            mapEnabled: true,
            // === 线路动画状态 ===
            animation: {
                playing: false,
                timer: null,
                speed: 2,               // km/s
                progress: 0,            // 米
                totalDistance: 0,       // 米
                points: [],
                markers: [],
                labels: [],
                reachedStations: 0,     // 已到达站数（含起点）
                follow: true,           // 自动跟随
            },
            // === 录制状态 ===
            recording: false,
            recorder: null,
            statsOverlayEl: null,
            mapItems: {
                polyline: VueReactivity.shallowRef(null),
                polylineOpposite: VueReactivity.shallowRef(null),
                markers: VueReactivity.shallowRef([]),
                markersOpposite: VueReactivity.shallowRef([]),
                texts: VueReactivity.shallowRef([]),
                textsOpposite: VueReactivity.shallowRef([]),
                infowindow: VueReactivity.shallowRef(null),
                satelliteLayer: VueReactivity.shallowRef(null),
                labelsLayer: VueReactivity.shallowRef(null),
                lineMap: VueReactivity.shallowRef([]),
            },
            fileInput: VueReactivity.shallowRef(null),
            fileReader: VueReactivity.shallowRef(null),
            chrome: true,
            routeSearchResultGot: false,
        }
    },
    methods: {
        mapInit() {
            if(!window.AMapKey){
                document.getElementById('mapPanelFooter').querySelectorAll('button').forEach(button => button.disabled = true);
                return;
            }
            document.getElementById('amap').innerHTML = '';

            AMapLoader.load({
                "key": window.AMapKey,
                "version": "2.0",
                "plugins": ['AMap.PlaceSearch', 'AMap.Driving', 'AMap.DistrictSearch', 'AMap.LineSearch']
            }).then((AMap)=>{
                this.map = new AMap.Map('amap', {
                    showIndoorMap: false,
                    rotateEnable: false,
                    doubleClickZoom: false,
                    isHotspot: false,
                    resizeEnable: true,
                    features: ['bg', 'road', 'point'],
                    defaultCursor: 'move',
                    mapStyle: this.settings.map.mapStyle.current
                });

                this.mapItems.labelsLayer = new AMap.LabelsLayer({
                    zooms: [3, 20],
                    zIndex: 120,
                    visible: true,
                    collision: parseInt(this.settings.map.showStationName.current),
                    animation: true,
                });
                
                this.map.add(this.mapItems.labelsLayer);
                this.map.on('click', function(e) {
                    this.clickPoint(e.lnglat.getLng(), e.lnglat.getLat());
                }, this);

                this.loadMapLine(true);
                this.map.resize();
                this.chrome = AMap.Browser.chrome;
                // 创建动画数据浮层
                this.$nextTick(() => this.createStatsOverlay());
            }).catch((e)=>{
                this.$emit('toast', ['地图加载失败', '', '地图加载失败，可能是网络问题？', false]);
            });
            return;
        },

        // 创建底部数据浮层（直接挂到 #amap 下，不破坏 AMap 容器结构）
        createStatsOverlay() {
            const amapEl = document.getElementById('amap');
            if (!amapEl) return;
            // AMap 容器一般已有 position，没有则设为 relative
            if (getComputedStyle(amapEl).position === 'static') {
                amapEl.style.position = 'relative';
            }
            let el = amapEl.querySelector('.animation-stats-overlay');
            if (!el) {
                el = document.createElement('div');
                el.className = 'animation-stats-overlay';
                el.style.cssText = [
                    'position: absolute',
                    'bottom: 16px',
                    'left: 50%',
                    'transform: translateX(-50%)',
                    'padding: 6px 16px',
                    'border-radius: 18px',
                    'color: #ffffff',
                    'font-size: 15px',
                    'font-weight: 600',
                    'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
                    'text-shadow: 0 1px 2px rgba(0,0,0,0.45)',
                    'z-index: 100',
                    'pointer-events: none',
                    'white-space: nowrap',
                    'letter-spacing: 0.3px',
                    'display: none',
                    'box-shadow: 0 2px 8px rgba(0,0,0,0.15)'
                ].join(';');
                amapEl.appendChild(el);
            }
            this.statsOverlayEl = el;
            this.updateStatsOverlay();
        },

        // 更新浮层内容与颜色
        updateStatsOverlay() {
            const el = this.statsOverlayEl;
            if (!el) return;
            if (!this.animation.progress || this.animation.progress <= 0) {
                el.style.display = 'none';
                return;
            }
            el.style.display = 'block';
            el.style.backgroundColor = this.hexToRgba(this.line.lineColor, 0.78);
            const km = (this.animation.progress / 1000).toFixed(1);
            const stations = this.animation.reachedStations || 0;
            el.textContent = `${km}km / ${stations}站`;
        },

        hexToRgba(hex, alpha) {
            if (!hex) return `rgba(0,0,0,${alpha})`;
            let h = String(hex).replace('#', '').trim();
            if (h.length === 3) h = h.split('').map(c => c + c).join('');
            if (h.length !== 6) return `rgba(0,0,0,${alpha})`;
            const r = parseInt(h.substr(0, 2), 16);
            const g = parseInt(h.substr(2, 2), 16);
            const b = parseInt(h.substr(4, 2), 16);
            return `rgba(${r},${g},${b},${alpha})`;
        },

        onFullscreenChange() {
            // 全屏切换后地图容器尺寸变化，需要 resize（延迟以等待尺寸生效）
            this.$nextTick(() => {
                setTimeout(() => {
                    if (this.map) {
                        try { this.map.resize(); } catch (e) {}
                    }
                }, 100);
            });
        },

        elementFullScreen(id) {
            var div = document.getElementById(id);
            if(div.requestFullscreen){ div.requestFullscreen(); }
            else if(div.webkitRequestFullScreen){ div.webkitRequestFullScreen(); }
            else if(div.mozRequestFullScreen){ div.mozRequestFullScreen(); }
            else if(div.msRequestFullscreen){ div.msRequestFullscreen(); }
            this.map.resize();
        },
        exitFullScreen() {
            if(document.exitFullScreen){ document.exitFullScreen(); }
            else if(document.mozCancelFullScreen){ document.mozCancelFullScreen(); }
            else if(document.webkitExitFullscreen){ document.webkitExitFullscreen(); }
            else if(document.msExitFullscreen){ document.msExitFullscreen(); }
            this.map.resize();
        },
        getFullScreenElement() {
            return (
                document.fullscreenElement ||
                document.mozFullScreenElement ||
                document.msFullScreenElement ||
                document.webkitFullscreenElement || null
            );
        },

        clickPoint(lng, lat) {
            if(this.selectedMapTool == 'watch'){ return; }
            this.newNode(lng, lat);
        },
        clickNode(e) {
            if(e.target.getExtData() === null){
                this.clickPoint(e.lnglat.lng, e.lnglat.lat);
            }else if(this.selectedMapTool == 'watch'){
                this.selectedNode = e.target.getExtData();
                this.selectNode(this.selectedNode);
            }else{
                this.clickPoint(this.nodes[e.target.getExtData()].lng, this.nodes[e.target.getExtData()].lat);
            }
        },
        clickPolyline(e) {
            this.clickPoint(e.lnglat.getLng(), e.lnglat.getLat());
        },
        deleteNode() {
            this.saveOriginal();
            this.line.route[this.trueDirection].splice(this.selectedNode, 1);
            this.selectedNode -= 1;
            if(this.selectedNode < 0){ this.selectedNode = 0; }
            this.loadMapLine(false);
        },
        deleteNodes() {
            this.saveOriginal();
            this.lastSelectedWayPoint = null;
            if(this.selectedNode == 0){
                var nextStation = null;
                this.nodes.forEach((node, index) => {
                    if(index > this.selectedNode && nextStation === null && node.type == 'station'){
                        nextStation = index;
                    }
                });
                if(nextStation !== null){ this.nodes.splice(0, nextStation); }
                else{ this.nodes.splice(0, 1); }
            }else{
                var lastStation = 0;
                this.nodes.slice(0, this.selectedNode).forEach((node, index) => {
                    if(node.type == 'station'){ lastStation = index; }
                });
                this.nodes.splice(lastStation + 1, this.selectedNode - lastStation);
                this.selectedNode = lastStation;

                if(this.selectedNode != this.nodes.length - 1){
                    var nextStation = this.nodes.findIndex((node, index) => {
                        return (index > this.selectedNode) && (node.type == 'station');
                    });
                    this.nodes.splice(this.selectedNode + 1, nextStation - this.selectedNode - 1);

                    var drivingSearch = new AMap.Driving({ policy: AMap.DrivingPolicy.LEAST_TIME });
                    AMap.Event.addListener(drivingSearch, "complete", this.autoSetRouteBehind);
                    drivingSearch.search(
                        new AMap.LngLat(this.nodes[this.selectedNode].lng, this.nodes[this.selectedNode].lat),
                        new AMap.LngLat(this.nodes[this.selectedNode + 1].lng, this.nodes[this.selectedNode + 1].lat)
                    );
                }
            }
            if(this.nodes.length && !this.stations.length){ this.setShowStationsOnly(false); }
            this.loadMapLine(false);
        },
        changeNode() {
            this.saveOriginal();
            var index = this.selectedNode;
            this.lastSelectedWayPoint = null;
            this.setShowStationsOnly(false);
            if(this.trueDirection == 'up'){
                this.line.route.up[index].type == 'station'?
                this.line.route.up[index].type = 'waypoint':
                this.line.route.up[index].type = 'station';
            }else{
                this.line.route.down[index].type == 'station'?
                this.line.route.down[index].type = 'waypoint':
                this.line.route.down[index].type = 'station';
            }
            this.loadMapLine(false);
        },
        newNode(lng, lat) {
            this.saveOriginal();
            if(this.selectedMapTool == 'newStationSmart'){
                if(this.lastSelectedWayPoint !== null){
                    this.selectedNode = this.lastSelectedWayPoint;
                    this.lastSelectedWayPoint = null;
                }
            }

            var index = this.selectedNode;
            if(this.selectedMapMode == 'after'){ index += 1; }

            var newNode;
            if(this.selectedMapTool == 'watch'){ return; }
            else if(this.selectedMapTool == 'newWaypoint'){
                newNode = {
                    'type': 'waypoint',
                    'name': '途经点 #' + this.positionId(lng, lat),
                    'lng': lng,
                    'lat': lat
                };
            }else{
                var stationSearch = new AMap.PlaceSearch({
                    city: '全国', type: '公交车站',
                    pageSize: 1, pageIndex: 1,
                    map: null, panel: null
                });
                stationSearch.searchNearBy('', [lng, lat], 200, this.autoRenameStation);

                newNode = {
                    'type': 'station',
                    'name': '正在生成站名…',
                    'lng': lng,
                    'lat': lat
                };

                if(this.selectedMapTool == 'newStationSmart' && this.nodes.length){
                    var drivingSearch = new AMap.Driving({ policy: AMap.DrivingPolicy.LEAST_TIME });
                    AMap.Event.addListener(drivingSearch, "complete", this.autoSetRouteAhead);
                    drivingSearch.search(
                        new AMap.LngLat(this.nodes[this.selectedNode].lng, this.nodes[this.selectedNode].lat),
                        new AMap.LngLat(lng, lat)
                    );
                    if(this.routeSearchResultGot !== null){
                        setTimeout(() => {
                            if(!this.routeSearchResultGot){
                                this.$emit('toast', ['自动算路超时', '', '如果自动算路失败，请检查 API Key', false]);
                            }
                            this.routeSearchResultGot = null;
                        }, 2000);
                    }
                }
            }

            this.line.route[this.trueDirection].splice(index, 0, newNode);

            if(this.selectedMapMode == 'after'){ this.selectedNode += 1; }
            if(this.selectedNode < 0 || this.selectedNode >= this.nodes.length){ this.selectedNode = 0; }

            this.loadMapLine(false);
        },
        autoRenameStation(status, result){
            if(status == "complete"){
                this.nodes[this.selectedNode].name = result.poiList.pois[0].name.replace(/\(.*\)$/, '');
            }else{
                this.nodes[this.selectedNode].name = '新站点 #'+ this.positionId(this.nodes[this.selectedNode].lng, this.nodes[this.selectedNode].lat);
            }
            if(this.settings.map.showStationName.current){ this.loadMapLine(false); }
        },
        autoSetRouteAhead(result){
            this.routeSearchResultGot = true;
            if(result.routes[0].steps.length){
                var lastLngLat;
                result.routes[0].steps.forEach(step => {
                    step.path.forEach(lnglat => {
                        if(this.selectedNode && lnglat.getLng() == this.nodes[this.selectedNode - 1].lng && lnglat.getLat() == this.nodes[this.selectedNode - 1].lat){
                            return;
                        }
                        this.nodes.splice(this.selectedNode, 0, {
                            'type': 'waypoint',
                            'name': '途经点 #' + this.positionId(lnglat.getLng(), lnglat.getLat()),
                            'lng': lnglat.getLng(),
                            'lat': lnglat.getLat()
                        });
                        lastLngLat = lnglat;
                        this.selectedNode ++;
                    });
                });
                this.nodes[this.selectedNode].lng = lastLngLat.getLng();
                this.nodes[this.selectedNode].lat = lastLngLat.getLat();

                if(this.selectedNode != this.nodes.length - 1){
                    var nextStation = this.nodes.findIndex((node, index) => {
                        return (index > this.selectedNode) && (node.type == 'station');
                    });
                    this.nodes.splice(this.selectedNode + 1, nextStation - this.selectedNode - 1);

                    var drivingSearch = new AMap.Driving({ policy: AMap.DrivingPolicy.LEAST_TIME });
                    AMap.Event.addListener(drivingSearch, "complete", this.autoSetRouteBehind);
                    drivingSearch.search(
                        new AMap.LngLat(this.nodes[this.selectedNode].lng, this.nodes[this.selectedNode].lat),
                        new AMap.LngLat(this.nodes[this.selectedNode + 1].lng, this.nodes[this.selectedNode + 1].lat)
                    );
                }

                this.loadMapLine(false);
            }
        },
        autoSetRouteBehind(result){
            var lastLngLat;
            var originStation = this.selectedNode;
            result.routes[0].steps.forEach(step => {
                step.path.forEach(lnglat => {
                    if(this.selectedNode && lnglat.getLng() == this.nodes[this.selectedNode].lng && lnglat.getLat() == this.nodes[this.selectedNode].lat){
                        return;
                    }
                    this.nodes.splice(this.selectedNode + 1, 0, {
                        'type': 'waypoint',
                        'name': '途经点 #' + this.positionId(lnglat.getLng(), lnglat.getLat()),
                        'lng': lnglat.getLng(),
                        'lat': lnglat.getLat()
                    });
                    lastLngLat = lnglat;
                    this.selectedNode ++;
                });
            });
            this.selectedNode = originStation;
            this.loadMapLine(false);
        },
        selectNode(index, setCenter = false) {
            try{ this.mapItems.infoWindow.close(); }catch(e){}

            if(this.selectedNode == index){
                this.mapItems.infoWindow = new AMap.InfoWindow({
                    content: this.nodes[this.selectedNode].name + "<br /><small>(" + this.nodes[this.selectedNode].lng + ", "
                        + this.nodes[this.selectedNode].lat + ")</small>",
                    closeWhenClickMap: true
                });
                var position = new AMap.LngLat(this.nodes[this.selectedNode].lng, this.nodes[this.selectedNode].lat);
                this.mapItems.infoWindow.open(this.map, position);
            }else{
                this.selectedNode = index;
                this.lastSelectedWayPoint = null;
            }

            if(this.renameEnabled){
                if(this.nodes[this.selectedNode].name.indexOf("新站点 #") === 0 || this.nodes[this.selectedNode].name.indexOf("途经点 #") === 0){
                    this.nodes[this.selectedNode].name = '';
                }
                this.loadMapLine(false);
            }
            if(setCenter){ this.map.setCenter([this.nodes[index].lng, this.nodes[index].lat]); }
        },

        setDirection(direction) {
            if(this.selectedNode < 0){ this.selectedNode = 0; }
            if(this.line.route.up.length && this.line.route.down.length){
                var selectedNodeName = this.nodes[this.selectedNode].name;
                this.selectedDirection = direction;
                this.selectedNode = this.nodes.findIndex((node) => { return (node.name == selectedNodeName); });
                if(this.selectedNode < 0){ this.selectedNode = 0; }
            }else{
                this.selectedDirection = direction;
                this.selectedNode = 0;
            }
            this.loadMapLine(false);
        },
        setMapMode(mode){
            this.selectedMapMode = mode;
            if(mode == 'before' && this.selectedMapTool == 'newStationSmart'){
                this.setMapTool('newStation');
            }
        },
        setMapTool(tool){
            if(!this.map){ return; }
            try{ this.mapItems.infowindow.close(); }catch(e){};

            this.selectedMapTool = tool;

            if(tool == 'watch'){
                this.map.setDefaultCursor('move');
            }else if(tool == 'newStationSmart'){
                this.map.setDefaultCursor('crosshair');
                this.setShowStationsOnly(true);
                this.setMapMode('after');
            }else{
                this.map.setDefaultCursor('crosshair');
                this.setShowStationsOnly(false);
            }
        },
        setShowStationsOnly(option){
            if(option === null){ option = !this.showStationsOnly; }
            else if(option == this.showStationsOnly){ return; }

            if(this.nodes.length && option == true && this.nodes[this.selectedNode].type == 'waypoint'){
                this.lastSelectedWayPoint = this.selectedNode;
            }else if(option == false && this.lastSelectedWayPoint !== null){
                this.selectedNode = this.lastSelectedWayPoint;
                this.lastSelectedWayPoint = null;
            }

            this.showStationsOnly = option;

            if(this.nodes.length && option == true && this.nodes[this.selectedNode].type != 'station'){
                var nextStation = this.nodes.findIndex((node, index) => {
                    return (index > this.selectedNode) && (node.type == 'station');
                });
                if(nextStation != -1){ this.selectedNode = nextStation; }
                else{
                    var nextStation = this.selectedNode;
                    this.nodes.forEach((node, index) => {
                        if(index < this.selectedNode && node.type == 'station'){ nextStation = index; }
                    });
                    if(nextStation < this.selectedNode){ this.selectedNode = nextStation; }
                    else{ this.selectedNode = 0; }
                }
            }

            if(option == true && this.selectedMapTool != 'watch' && this.selectedMapTool != 'newStationSmart'){
                this.setMapTool('watch');
            }else if(option == false && this.selectedMapTool != 'newStation' && this.selectedMapTool != 'newWaypoint'){
                this.setMapTool('watch');
            }
        },
        setSatelliteLayer() {
            if(this.satelliteEnabled){
                this.map.remove(this.mapItems.satelliteLayer);
                this.mapItems.satelliteLayer.destroy();
                this.mapItems.satelliteLayer = null;
            }else{
                this.mapItems.satelliteLayer = new AMap.TileLayer.Satellite();
                this.map.add(this.mapItems.satelliteLayer);
            }
            this.satelliteEnabled = !this.satelliteEnabled;
        },
        setMapLayer() {
            if(this.mapEnabled){ this.map.setFeatures([]); }
            else{ this.map.setFeatures(['bg', 'road', 'point']); }
            this.mapEnabled = !this.mapEnabled;
        },

        setRenameMode(){
            this.renameEnabled = !this.renameEnabled;
            if(this.renameEnabled){
                this.saveOriginal();
                if(this.nodes[this.selectedNode].name.indexOf("新站点 #") === 0 || this.nodes[this.selectedNode].name.indexOf("途经点 #") === 0){
                    this.nodes[this.selectedNode].name = '';
                }
            }
            this.loadMapLine(false);
        },
        renameKeyPress(e) {
            e = e?e:event;
            if(e.keyCode == 13){ this.setRenameMode(); }
        },
        checkColor() {
            var regex = /^#[0-9A-F]{6}$/i;
            if(this.line.lineColor.indexOf('#') !== 0){ this.line.lineColor = '#' + this.line.lineColor; }
            if(!regex.test(this.line.lineColor)){
                this.$emit('toast', ['颜色错误', '', this.line.lineColor.slice(1) + ' 不是合法的六位十六进制颜色值…', false]);
                this.line.lineColor = '#00D3FC';
            }
            this.loadMapLine(false);
        },

        reverseDirection(){
            [this.line.route.up, this.line.route.down] = [this.line.route.down, this.line.route.up];
            this.loadMapLine(false);
        },

        searchCity(){
            if(!this.cityName){ return; }
            var districtSearch = new AMap.DistrictSearch({ level: 'city', subdistrict: 0 });
            districtSearch.search(this.cityName, this.getCity);
        },
        getCity(status, result){
            if(status == "complete"){
                this.cityName = result.districtList[0].name;
                this.line.cityName = result.districtList[0].name;
                this.map.setCity(result.districtList[0].adcode);
            }else{
                this.$emit('toast', ['地区错误', '', `无法解析地区 ${this.cityName}…`, false]);
                this.cityName = this.line.cityName;
            }
        },

        loadLine() {
            this.setMapTool("watch");
            this.selectedNode = 0;
            this.selectedDirection = "up";
            this.renameEnabled = false;
            this.cityName = this.line.cityName;
            this.$nextTick(() => {
                document.getElementById('lineColor').jscolor.fromString(this.line.lineColor);
                this.loadMapLine(true, true);
                this.updateStatsOverlay();
            });
        },

        loadMapLine(resetCenter = true, resizeMap = false){
            if(this.animation.playing || this.animation.timer){ this.pauseAnimation(); }
            this.animation.progress = 0;
            this.animation.points = [];
            this.animation.markers = [];
            this.animation.labels = [];
            this.animation.totalDistance = 0;
            this.animation.reachedStations = 0;
            this.updateStatsOverlay();

            this.mapItems.labelsLayer.setCollision(parseInt(this.settings.map.showStationName.current));
            this.map.setMapStyle(this.settings.map.mapStyle.current);

            try {
                if(this.mapItems.polyline){
                    this.map.remove(this.mapItems.polyline);
                    this.mapItems.polyline = null;
                }
                if(this.mapItems.markers.length){
                    this.map.remove(this.mapItems.markers);
                    this.mapItems.markers = [];
                }
                if(this.mapItems.texts.length){
                    this.mapItems.labelsLayer.remove(this.mapItems.texts);
                    this.mapItems.texts = [];
                }
                if(this.mapItems.polylineOpposite){
                    this.map.remove(this.mapItems.polylineOpposite);
                    this.mapItems.polylineOpposite = null;
                }
                if(this.mapItems.markersOpposite.length){
                    this.map.remove(this.mapItems.markersOpposite);
                    this.mapItems.markersOpposite = [];
                }
                if(this.mapItems.textsOpposite.length){
                    this.mapItems.labelsLayer.remove(this.mapItems.textsOpposite);
                    this.mapItems.textsOpposite = [];
                }
                if(this.mapItems.infoWindow){ this.mapItems.infoWindow.close(); }
            } catch(e) {}

            if(this.nodes.length){
                this.mapItems.polyline = this.generatePolyline(this.nodes, 1, this.line.lineColor, 15);
                this.mapItems.polyline.on('click', this.clickPolyline, this);
                var stations = this.generateMarkers(this.stations, 18, 1, this.line.lineColor, this.trueDirection, true, parseFloat(this.settings.map.showStationName.current), 2);
                this.mapItems.markers = stations.markers;
                this.mapItems.texts = stations.labels;

                this.map.add(this.mapItems.polyline);
                this.map.add(this.mapItems.markers);
                this.mapItems.labelsLayer.add(this.mapItems.texts);
            }

            var opposite = this.trueDirection == 'up'?'down':'up';
            if(this.isBilateral && this.settings.map.showOpposite.current != "0" && this.line.route[opposite].length){
                this.mapItems.polylineOpposite = this.generatePolyline(this.line.route[opposite], parseFloat(this.settings.map.showOpposite.current), this.line.lineColor, 14);
                this.mapItems.polylineOpposite.on('click', this.clickPolyline, this);
                var stations = this.generateMarkers(this.line.route[opposite], 17, parseFloat(this.settings.map.showOpposite.current), this.line.lineColor, opposite, false, parseFloat(this.settings.map.showStationName.current), 1);
                this.mapItems.markersOpposite = stations.markers;
                this.mapItems.textsOpposite = stations.labels;

                this.map.add(this.mapItems.polylineOpposite);
                this.map.add(this.mapItems.markersOpposite);
                this.mapItems.labelsLayer.add(this.mapItems.textsOpposite);
            }

            if(resizeMap){ this.map.resize(); }
            if(resetCenter){ this.map.setFitView(); }
        },

        // ================= 线路动画 =================
        prepareAnimation() {
            if (!this.mapItems.polyline || !this.nodes.length) return false;

            const nodes = this.nodes;
            const points = [];
            const stationDists = [];
            let total = 0;

            for (let i = 0; i < nodes.length; i++) {
                if (i > 0) {
                    total += AMap.GeometryUtil.distance(
                        [nodes[i - 1].lng, nodes[i - 1].lat],
                        [nodes[i].lng, nodes[i].lat]
                    );
                }
                points.push({ lng: nodes[i].lng, lat: nodes[i].lat, dist: total });
                if (nodes[i].type === 'station'){ stationDists.push(total); }
            }

            if (total <= 0) return false;
            if (this.mapItems.markers.length !== stationDists.length) return false;

            this.animation.points = points;
            this.animation.totalDistance = total;
            this.animation.markers = this.mapItems.markers.map((marker, i) => ({
                marker,
                dist: stationDists[i] ?? 0
            }));
            this.animation.labels = this.mapItems.texts.map((label, i) => ({
                label,
                dist: stationDists[i] ?? 0
            }));

            return true;
        },

        buildPathAtDistance(points, targetDist) {
            const path = [];
            for (let i = 0; i < points.length; i++) {
                const p = points[i];
                if (p.dist <= targetDist){
                    path.push(new AMap.LngLat(p.lng, p.lat));
                }else{
                    if (i > 0){
                        const prev = points[i - 1];
                        const segDist = p.dist - prev.dist;
                        if (segDist > 0){
                            const ratio = (targetDist - prev.dist) / segDist;
                            path.push(new AMap.LngLat(
                                prev.lng + (p.lng - prev.lng) * ratio,
                                prev.lat + (p.lat - prev.lat) * ratio
                            ));
                        }
                    }
                    break;
                }
            }
            return path;
        },

        updateAnimationFrame() {
            if (!this.mapItems.polyline) return;

            const path = this.buildPathAtDistance(this.animation.points, this.animation.progress);
            this.mapItems.polyline.setPath(path);

            this.animation.markers.forEach(({ marker, dist }) => {
                try {
                    if (dist <= this.animation.progress) marker.show();
                    else marker.hide();
                } catch (e) {}
            });

            this.animation.labels.forEach(({ label, dist }) => {
                try {
                    if (dist <= this.animation.progress) label.show();
                    else label.hide();
                } catch (e) {}
            });

            // 已到达站数（含起点，dist=0 在 progress=0 时算入）
            this.animation.reachedStations = this.animation.markers.filter(
                ({ dist }) => dist <= this.animation.progress + 0.001
            ).length;

            // 自动跟随：每帧 setCenter，生长点始终在容器中心
            if (this.animation.follow && path.length){
                const last = path[path.length - 1];
                try {
                    this.map.setCenter([last.getLng(), last.getLat()]);
                } catch (e) {}
            }

            // 更新底部数据浮层
            this.updateStatsOverlay();
        },

        toggleAnimation() {
            if (this.animation.playing){ this.pauseAnimation(); }
            else { this.playAnimation(); }
        },

        playAnimation() {
            if (!this.nodes.length || !this.mapItems.polyline){
                this.$emit('toast', ['线路动画', '', '请先在地图上绘制线路', false]);
                return;
            }

            if (!this.animation.points.length ||
                this.animation.progress >= this.animation.totalDistance){
                if (!this.prepareAnimation()){
                    this.$emit('toast', ['线路动画', '', '无法准备动画数据，请检查线路', false]);
                    return;
                }
                this.animation.progress = 0;
                this.mapItems.polyline.setPath([]);
                this.animation.markers.forEach(({ marker }) => { try { marker.hide(); } catch (e) {} });
                this.animation.labels.forEach(({ label }) => { try { label.hide(); } catch (e) {} });

                // 开始前对齐起点视角
                if (this.animation.follow && this.animation.points.length){
                    const p0 = this.animation.points[0];
                    try { this.map.setCenter([p0.lng, p0.lat]); } catch (e) {}
                }
            }

            if (this.animation.timer){
                cancelAnimationFrame(this.animation.timer);
                this.animation.timer = null;
            }

            this.animation.playing = true;
            const speedMPerSec = Math.max(0.1, parseFloat(this.animation.speed) || 2) * 1000;
            let lastTime = performance.now();

            const animate = (now) => {
                if (!this.animation.playing) return;
                const dt = (now - lastTime) / 1000;
                lastTime = now;

                this.animation.progress = Math.min(
                    this.animation.progress + speedMPerSec * dt,
                    this.animation.totalDistance
                );

                this.updateAnimationFrame();

                if (this.animation.progress >= this.animation.totalDistance){
                    this.animation.playing = false;
                    this.animation.timer = null;
                    this.$emit('toast', ['线路动画', '', '线路动画播放完成~']);
                    // 播放完成时如果正在录制，延迟一会再停止（保留完成画面）
                    if (this.recording) {
                        setTimeout(() => this.stopRecording(), 800);
                    }
                }else{
                    this.animation.timer = requestAnimationFrame(animate);
                }
            };
            this.animation.timer = requestAnimationFrame(animate);
        },

        pauseAnimation() {
            this.animation.playing = false;
            if (this.animation.timer){
                cancelAnimationFrame(this.animation.timer);
                this.animation.timer = null;
            }
        },

        resetAnimation() {
            this.pauseAnimation();
            this.animation.progress = 0;
            this.animation.points = [];
            this.animation.markers = [];
            this.animation.labels = [];
            this.animation.totalDistance = 0;
            this.animation.reachedStations = 0;
            this.updateStatsOverlay();
            this.loadMapLine(true);
        },

        // ============= 录制动画 =============
        toggleRecording() {
            if (this.recording) this.stopRecording();
            else this.startRecording();
        },

        async startRecording() {
            if (this.recording) return;
            if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
                this.$emit('toast', ['录制', '', '当前浏览器不支持屏幕录制，请使用 Chrome / Edge 最新版', false]);
                return;
            }
            if (typeof MediaRecorder === 'undefined') {
                this.$emit('toast', ['录制', '', '当前浏览器不支持 MediaRecorder', false]);
                return;
            }
            if (!this.nodes.length || !this.mapItems.polyline) {
                this.$emit('toast', ['录制', '', '请先在地图上绘制线路', false]);
                return;
            }

            this.$emit('toast', ['录制', '', '请在弹窗中选择「当前标签页」，录制期间请勿切换标签页', false]);

            try {
                const stream = await navigator.mediaDevices.getDisplayMedia({
                    video: { frameRate: 30 },
                    audio: false
                });

                const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
                const mimeType = mimeCandidates.find(t => MediaRecorder.isTypeSupported(t)) || '';
                const chunks = [];
                const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

                recorder.ondataavailable = (e) => {
                    if (e.data && e.data.size > 0) chunks.push(e.data);
                };
                recorder.onstop = () => {
                    stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
                    this.recording = false;
                    this.recorder = null;
                    if (!chunks.length) {
                        this.$emit('toast', ['录制', '', '录制没有产生数据', false]);
                        return;
                    }
                    const blob = new Blob(chunks, { type: 'video/webm' });
                    const name = (this.line.lineName || '未命名线路') + '-线路动画.webm';
                    try {
                        downloadFile(name, blob, 'video/webm');
                        this.$emit('toast', ['录制', '', '动画视频已保存~']);
                    } catch (e) {
                        this.$emit('toast', ['录制', '', '保存失败：' + e, false]);
                    }
                };

                // 用户停止共享时同步停止录制
                stream.getVideoTracks().forEach(track => {
                    track.addEventListener('ended', () => {
                        if (this.recorder && this.recorder.state !== 'inactive') {
                            try { this.recorder.stop(); } catch (e) {}
                        }
                    });
                });

                this.recorder = recorder;
                this.recording = true;
                recorder.start();

                // 准备从头播放：清空进度，播放时重新 prepare
                this.pauseAnimation();
                this.animation.progress = 0;
                this.animation.points = [];
                this.animation.markers = [];
                this.animation.labels = [];
                this.animation.totalDistance = 0;
                this.animation.reachedStations = 0;
                this.updateStatsOverlay();

                setTimeout(() => {
                    if (!this.animation.playing) this.playAnimation();
                }, 500);
            } catch (e) {
                this.recording = false;
                this.recorder = null;
                if (e && e.name === 'NotAllowedError') {
                    this.$emit('toast', ['录制', '', '已取消屏幕共享', false]);
                } else {
                    this.$emit('toast', ['录制', '', '录制失败：' + (e.message || e), false]);
                }
            }
        },

        stopRecording() {
            if (this.recorder && this.recorder.state !== 'inactive') {
                try { this.recorder.stop(); } catch (e) {}
            }
            // 实际 recording=false 会在 onstop 回调里设置，这里先改 UI 状态
            this.recording = false;
        },
        // ================ 线路动画结束 ================

        appendLineToLineMap(lineFile){
            if(!lineFile){ lineFile = this.line; }

            var newLineOnLineMap = {
                data: { lineFile: deepClone(lineFile) },
                figure: { polylineUp: null, polylineDown: null, stationsUp: [], stationsDown: [] },
                config: { showLineUp: false, showLineDown: false, showStations: false }
            };

            let showLines = this.settings.lineMap.showLinesByDefault.current === '1';
            let showStations = this.settings.lineMap.showStationsByDefault.current === '1';

            if(lineFile.route.up.length){
                newLineOnLineMap.config.showLineUp = showLines;
                newLineOnLineMap.figure.polylineUp = this.generatePolyline(lineFile.route.up, 1, lineFile.lineColor, 13);
                newLineOnLineMap.figure.polylineUp.on('click', this.clickPolyline, this);
                if(showLines){ this.map.add(newLineOnLineMap.figure.polylineUp); }

                newLineOnLineMap.config.showStations = showStations;
                newLineOnLineMap.figure.stationsUp = this.generateMarkers(lineFile.route.up, 15, 1, lineFile.lineColor, 'up', false, false).markers;
                if(showStations){ this.map.add(newLineOnLineMap.figure.stationsUp); }
            }
            if((lineFile.lineType % 2) == 1 && lineFile.route.down.length){
                newLineOnLineMap.config.showLineDown = showLines;
                newLineOnLineMap.figure.polylineDown = this.generatePolyline(lineFile.route.down, 1, lineFile.lineColor, 12);
                newLineOnLineMap.figure.polylineDown.on('click', this.clickPolyline, this);
                if(showLines){ this.map.add(newLineOnLineMap.figure.polylineDown); }

                newLineOnLineMap.config.showStations = showStations;
                newLineOnLineMap.figure.stationsDown = this.generateMarkers(lineFile.route.down, 15, 1, lineFile.lineColor, 'down', false, false).markers;
                if(showStations){ this.map.add(newLineOnLineMap.figure.stationsDown); }
            }

            this.mapItems.lineMap.push(newLineOnLineMap);
            this.$forceUpdate();
        },

        editLineOfLineMap(index){
            this.$emit('loadline', this.mapItems.lineMap[index].data.lineFile);
            this.removeLineFromLineMap(index);
            this.loadLine();
            this.$emit('toast', ['编辑线路', '', '当前线路已被移出线网，编辑完成后不要忘记加回线网哦~', false]);
            this.$forceUpdate();
        },

        removeLineFromLineMap(index){
            if(this.mapItems.lineMap[index].config.showLineUp){
                this.map.remove(this.mapItems.lineMap[index].figure.polylineUp);
                if(this.mapItems.lineMap[index].config.showStations){
                    this.map.remove(this.mapItems.lineMap[index].figure.stationsUp);
                }
            }
            if(this.mapItems.lineMap[index].config.showLineDown){
                this.map.remove(this.mapItems.lineMap[index].figure.polylineDown);
                if(this.mapItems.lineMap[index].config.showStations){
                    this.map.remove(this.mapItems.lineMap[index].figure.stationsDown);
                }
            }
            this.mapItems.lineMap.splice(index, 1);
            this.$forceUpdate();
        },

        setShowStationsOfLineMap(index){
            if(!this.mapItems.lineMap[index].config.showLineUp && !this.mapItems.lineMap[index].config.showLineDown){ return; }

            if(this.mapItems.lineMap[index].config.showStations){
                if(this.mapItems.lineMap[index].config.showLineUp){
                    this.map.remove(this.mapItems.lineMap[index].figure.stationsUp);
                }
                if(this.mapItems.lineMap[index].config.showLineDown){
                    this.map.remove(this.mapItems.lineMap[index].figure.stationsDown);
                }
            }else{
                if(this.mapItems.lineMap[index].config.showLineUp){
                    this.map.add(this.mapItems.lineMap[index].figure.stationsUp);
                }
                if(this.mapItems.lineMap[index].config.showLineDown){
                    this.map.add(this.mapItems.lineMap[index].figure.stationsDown);
                }
            }
            this.mapItems.lineMap[index].config.showStations = !this.mapItems.lineMap[index].config.showStations;
            this.$forceUpdate();
        },

        setShowLineOfLineMap(index, direction){
            if(direction == 'up'){
                if(this.mapItems.lineMap[index].config.showLineUp){
                    this.map.remove(this.mapItems.lineMap[index].figure.polylineUp);
                    if(this.mapItems.lineMap[index].config.showStations){
                        this.map.remove(this.mapItems.lineMap[index].figure.stationsUp);
                    }
                }else{
                    this.map.add(this.mapItems.lineMap[index].figure.polylineUp);
                    if(this.mapItems.lineMap[index].config.showStations){
                        this.map.add(this.mapItems.lineMap[index].figure.stationsUp);
                    }
                }
                this.mapItems.lineMap[index].config.showLineUp = !this.mapItems.lineMap[index].config.showLineUp;
            }else{
                if(this.mapItems.lineMap[index].config.showLineDown){
                    this.map.remove(this.mapItems.lineMap[index].figure.polylineDown);
                    if(this.mapItems.lineMap[index].config.showStations){
                        this.map.remove(this.mapItems.lineMap[index].figure.stationsDown);
                    }
                }else{
                    this.map.add(this.mapItems.lineMap[index].figure.polylineDown);
                    if(this.mapItems.lineMap[index].config.showStations){
                        this.map.add(this.mapItems.lineMap[index].figure.stationsDown);
                    }
                }
                this.mapItems.lineMap[index].config.showLineDown = !this.mapItems.lineMap[index].config.showLineDown;
            }
            this.$forceUpdate();
        },

        downloadLineMap(){
            var file = {lines: []};
            this.mapItems.lineMap.forEach(line => {
                file.lines.push(line.data.lineFile);
            });
            downloadFile('线网.json', JSON.stringify(file), "application/json");
            this.$emit('toast', ['保存线网', '', '保存线网成功~']);
        },

        checkDirection(){
            this.$nextTick(() => {
                if(!this.isBilateral && this.line.route.up.length == 0){
                    [this.line.route.up, this.line.route.down] = [this.line.route.down, this.line.route.up];
                }
                this.loadMapLine(false);
            });
        },

        showMapSettings(){
            if(this.getFullScreenElement()){ this.exitFullScreen(); }
            var m = bootstrap.Modal.getOrCreateInstance(document.getElementById("modalMapSettings"));
            m.show();
        },
        showLineMap(){
            if(this.getFullScreenElement()){ this.exitFullScreen(); }
            var m = bootstrap.Modal.getOrCreateInstance(document.getElementById("modalLineMap"));
            m.show();
        },

        getFile() {
            if(document.createEvent){
                var event = document.createEvent('MouseEvents');
                event.initEvent('click', true, true);
                this.fileInput.dispatchEvent(event);
            }else{
                this.fileInput.click();
            }
        },
        readFile() {
            if(!this.fileInput.files.length){ return; }
            this.fileReader.readAsText(this.fileInput.files[0]);
        },
        loadLineMap(){
            try{
                var lines = JSON.parse(this.fileReader.result);
                lines.lines.forEach(line => { this.appendLineToLineMap(line); });
            }catch(e){
                this.$emit('toast', ["读取线网", "", "读取线网失败: " + e, false]);
                return;
            }
            this.loadLine();
            this.$emit('toast', ["读取线网", "", "读取线网成功~"]);
        },

        positionId(lng, lat){
            return ('00000000' + Math.abs(CRC32C.str('(' + lng + ',' + lat + ')')).toString(16).toUpperCase()).slice(-8);
        },

        generatePolyline(route, opacity, color, zIndex){
            var path = [];
            route.forEach(node => { path.push(new AMap.LngLat(node.lng, node.lat)); });
            return new AMap.Polyline({
                path: path,
                zIndex: zIndex,
                strokeWeight: this.settings.map.lineStrokeWidth.current,
                strokeColor: color,
                strokeOpacity: opacity,
                showDir: true,
                lineJoin: 'round',
                lineCap: 'round'
            });
        },
        generateMarkers(nodes, zIndex, opacity, color, direc, setExtData, generateStationName = false, rank = 0){
            var stationImage = this.generateStationImage(opacity, color);
            var markers = [];
            var labels = [];
            nodes.forEach((node, index) => {
                if(node.type == 'station'){
                    var marker = new AMap.Marker({
                        position: new AMap.LngLat(node.lng, node.lat),
                        zIndex: zIndex,
                        offset: new AMap.Pixel(0, 0),
                        anchor: 'center',
                        icon: stationImage,
                        extData: setExtData ? node.id : null,
                    });
                    marker.on('click', this.clickNode, this);
                    markers.push(marker);

                    if(generateStationName){
                        var position = this.roadNamePosition(direc, node.id ? node.id : index);
                        var text = new AMap.LabelMarker({
                            name: node.name,
                            position: new AMap.LngLat(node.lng, node.lat),
                            zIndex: zIndex + 2,
                            rank: rank,
                            opacity: opacity,
                            text: {
                                content: node.name,
                                direction: position.direc,
                                offset: position.offset,
                                style: {
                                    fontSize: 12,
                                    fontWeight: 'normal',
                                    fillColor: 'black',
                                    strokeColor: 'white',
                                    strokeWidth: 4
                                }
                            },
                            extData: null
                        });
                        text.on('click', this.clickNode, this);
                        labels.push(text);
                    }
                    if(labels.length){
                        labels[labels.length - 1].setRank(rank + 3);
                        labels[0].setRank(rank + 4);
                    }
                }
            });
            return { markers: markers, labels: labels };
        },
        generateStationImage(opacity, color){
            if(this.settings.map.stationLightness.current == "origin"){
                return './assets/station.png';
            }else{
                var prefix = "data:image/svg+xml;base64,";
                var color = this.colorLightness(color, parseInt(this.settings.map.stationLightness.current));
                var side = 2 * parseFloat(this.settings.map.stationFillRadius.current) + parseFloat(this.settings.map.stationStrokeWidth.current);
                var svg = "<svg xmlns='http://www.w3.org/2000/svg' version='2' width='" + side + "' height='" + side + "'>" +
                    "<circle cx='" + (side / 2) + "' cy='" + (side / 2) +
                    "' r='" + this.settings.map.stationFillRadius.current + "' stroke='" + color + "' stroke-width='" + this.settings.map.stationStrokeWidth.current + "' " +
                    "stroke-opacity='" + opacity + "' fill='white' /></svg>";
                return prefix + window.btoa(svg);
            }
        },
        colorLightness(col, amt) {
            if(col.slice(0, 1) == "#"){ col = col.slice(1); }
            var num = parseInt(col, 16);
            var r = (num >> 16) + amt;
            if (r > 255) r = 255; else if (r < 0) r = 0;
            var g = ((num >> 8) & 0x00FF) + amt;
            if (g > 255) g = 255; else if (g < 0) g = 0;
            var b = (num & 0x0000FF) + amt;
            if (b > 255) b = 255; else if (b < 0) b = 0;
            return "#" + ('000000' + (b | (g << 8) | (r << 16)).toString(16)).slice(-6);
        },

        roadNamePosition(direction, index){
            var position = { direc: 'center', offset: [0, 0] };
            var nodes = this.line.route[direction];
            var nodeAhead = (index <= 1)?0:(index - 2);
            while(nodeAhead > 0 && nodes[index].lng == nodes[nodeAhead].lng & nodes[index].lat == nodes[nodeAhead].lat){
                nodeAhead --;
            }
            var dLng = nodes[index].lng - nodes[nodeAhead].lng;
            var dLat = nodes[index].lat - nodes[nodeAhead].lat;
            var angle = Math.atan2(dLat, dLng);
            var p = Math.PI / 8;

            if(angle < p && angle > -p){
                position.direc = 'bottom'; position.offset = [0, 2];
            }else if(angle < -p && angle > -3*p){
                position.direc = 'left'; position.offset = [-2, 10];
            }else if(angle < -3*p && angle > -5*p){
                position.direc = 'left'; position.offset = [-2, -2];
            }else if(angle < -5*p && angle > -7*p){
                position.direc = 'left'; position.offset = [-2, -12];
            }else if(angle > p && angle < 3*p){
                position.direc = 'right'; position.offset = [2, 10];
            }else if(angle > 3*p && angle < 5*p){
                position.direc = 'right'; position.offset = [4, -2];
            }else if(angle > 5*p && angle < 7*p){
                position.direc = 'right'; position.offset = [2, -12];
            }else{
                position.direc = 'top'; position.offset = [0, -4];
            }
            return position;
        },

        toggleShowOpposite(show) {
            if (!this.settings.map.showOpposite) return;
            this.settings.map.showOpposite.current = show ? '1' : '0';
            this.loadMapLine(false);
        },

        resetSettings(){
            for(const item in this.settings.map){
                this.settings.map[item].current = this.settings.map[item].default;
            }
        },

        saveOriginal(){
            if(this.settings.general.enableUndoFunc.current == "1"){
                this.originSelectedNode = this.selectedNode;
                this.$emit('modified');
            }
        },
        undo(){
            this.selectedNode = this.originSelectedNode;
            this.$nextTick(() => { this.loadMapLine(false); });
        },

        hotKey(event){
            var e = event || window.event || arguments.callee.caller.arguments[0];
            if(!e){ return; }
            var operated = false;
            if(e.ctrlKey || e.metaKey){
                switch(e.key){
                    case 'z':
                    case 'Z':
                        this.$emit('undo'); operated = true; break;
                    case '/':
                        this.changeNode(); operated = true; break;
                }
            }else{
                switch(e.key){
                    case 'Delete':
                        if(this.showStationsOnly){ this.deleteNodes(); }
                        else{ this.deleteNode(); }
                        operated = true; break;
                    case '1': this.setMapTool("watch"); operated = true; break;
                    case '2': this.setMapTool("newStationSmart"); operated = true; break;
                    case '3': this.setMapTool("newStation"); operated = true; break;
                    case '4': this.setMapTool("newWaypoint"); operated = true; break;
                }
            }
            if(operated){ e.preventDefault(); }
        },

        showKeySetupModal() {
            const el = document.getElementById("modalImportantNotice");
            if (!el) {
                this.$emit('toast', ['如何设置 Key', '',
                    '请前往 https://console.amap.com 申请 Web 端 (JS API) Key 和安全密钥，然后在「设置」→「通用设置」中填入。', false]);
                return;
            }
            bootstrap.Modal.getOrCreateInstance(el).show();
        },

        refreshPage() { location.reload(); },
    },
    computed: {
        title() {
            return this.line.lineName.length?this.line.lineName:'未命名线路';
        },
        subtitle() {
            var startStationName, endStationName;
            var routeUp = this.line.route.up;
            var routeDown = this.line.route.down;

            if(routeUp.length){
                var startStation = routeUp.find((node) => { return node.type == "station"; });
                if(startStation){ startStationName = startStation.name; }
                if(this.isRingLine){ endStationName = startStationName; }
                else{
                    routeUp.forEach(node => {
                        if(node.type == "station"){ endStationName = node.name; }
                    });
                }
            }

            if(this.isBilateral && routeDown.length){
                var startStationNameDown, endStationNameDown;
                var startStationDown = routeDown.find((node) => { return node.type == "station"; });
                if(startStationDown){ startStationNameDown = startStationDown.name; }
                if(this.isRingLine){ endStationNameDown = startStationNameDown; }
                else{
                    routeDown.forEach(node => {
                        if(node.type == "station"){ endStationNameDown = node.name; }
                    });
                }

                if(endStationName !== undefined && startStationNameDown != endStationName){
                    endStationName = endStationName + ' / ' + startStationNameDown;
                }
                if(startStationName !== undefined && endStationNameDown != startStationName){
                    startStationName = startStationName + ' / ' + endStationNameDown;
                }
                if(startStationName === undefined){ startStationName = endStationNameDown; }
                if(endStationName === undefined){ endStationName = startStationNameDown; }
            }

            if(startStationName !== undefined && endStationName !== undefined){
                return ('\u2002' + startStationName + (this.isBilateral?" ⇌ ":" ⇀ ") + endStationName);
            }
        },
        isBilateral() { return (this.line.lineType % 2) == 1; },
        isRingLine() { return this.line.lineType >= 3; },
        trueDirection() { return this.isBilateral?this.selectedDirection:'up'; },
        nodes() { return this.line['route'][this.trueDirection]; },
        stations() {
            var stations = [];
            this.nodes.forEach((node, index) => {
                if(node.type == "station"){ node.id = index; stations.push(node); }
            });
            return stations;
        },
        infoUp() {
            var length = 0, stationCount = 0;
            var route = [];
            if(this.line['route']['up'].length){
                this.line['route']['up'].forEach(node => {
                    route.push([node.lng, node.lat]);
                    if(node.type == 'station'){ stationCount ++; }
                });
                length = AMap.GeometryUtil.distanceOfLine(route);
            }
            return stationCount + "站 / " + (length / 1000).toFixed(1) + "km";
        },
        infoDown() {
            var length = 0, stationCount = 0;
            var route = [];
            if(this.line['route']['down'].length){
                this.line['route']['down'].forEach(node => {
                    route.push([node.lng, node.lat]);
                    if(node.type == 'station'){ stationCount ++; }
                });
                length = AMap.GeometryUtil.distanceOfLine(route);
            }
            return stationCount + "站 / " + (length / 1000).toFixed(1) + "km";
        },
    }
})